package controllers_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"

	"backend/config"
	"backend/controllers"
	"backend/models"
	"backend/routes"

	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

func setupCompleteRouter(t *testing.T) *gin.Engine {
	gin.SetMode(gin.TestMode)

	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("Failed to connect to test database: %v", err)
	}

	err = db.AutoMigrate(
		&models.Server{},
		&models.System{},
		&models.Documentation{},
		&models.Note{},
		&models.FeatureRequest{},
		&models.User{},
	)
	if err != nil {
		t.Fatalf("Failed to run migrations: %v", err)
	}

	config.DB = db

	r := gin.Default()
	routes.SetupAuthRoutes(r)
	routes.SetupUserRoutes(r)
	routes.SetupServerRoutes(r)
	routes.SetupSystemRoutes(r)
	routes.SetupDocumentationRoutes(r)
	routes.SetupNoteRoutes(r)
	routes.SetupFeatureRequestRoutes(r)
	routes.SetupSearchRoutes(r)
	return r
}

func doJSONReq(r *gin.Engine, method, path, token string, body interface{}) *httptest.ResponseRecorder {
	var buf *bytes.Buffer
	if body != nil {
		b, _ := json.Marshal(body)
		buf = bytes.NewBuffer(b)
	} else {
		buf = bytes.NewBuffer(nil)
	}
	req, _ := http.NewRequest(method, path, buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestSeedInitialData_Idempotent(t *testing.T) {
	setupCompleteRouter(t)

	// Call twice to verify idempotency
	config.SeedInitialData()
	config.SeedInitialData()

	var userCount, exampleCount, docCount, noteCount int64
	config.DB.Model(&models.User{}).Count(&userCount)
	config.DB.Model(&models.System{}).Where("is_example = ?", true).Count(&exampleCount)
	config.DB.Model(&models.Documentation{}).Count(&docCount)
	config.DB.Model(&models.Note{}).Count(&noteCount)

	if userCount != 1 {
		t.Fatalf("Expected 1 seeded admin user, got %d", userCount)
	}
	if exampleCount != 1 {
		t.Fatalf("Expected 1 seeded example system, got %d", exampleCount)
	}
	if docCount != 5 {
		t.Fatalf("Expected 5 seeded docs on example system, got %d", docCount)
	}
	if noteCount != 2 {
		t.Fatalf("Expected 2 seeded notes on example system, got %d", noteCount)
	}
}

func TestUserManagementAndDeactivation(t *testing.T) {
	r := setupCompleteRouter(t)
	adminToken := generateNamedTestToken(t, "superadmin", "Administrator")
	devToken := generateNamedTestToken(t, "dev1", "Developer")

	// Non-admin cannot access /api/users
	if w := doJSONReq(r, http.MethodGet, "/api/users", devToken, nil); w.Code != http.StatusForbidden {
		t.Fatalf("Expected 403 for Developer on /api/users, got %d", w.Code)
	}

	// Admin creates an Intern user
	wCreate := doJSONReq(r, http.MethodPost, "/api/users", adminToken, map[string]interface{}{
		"username":   "pkl_budi",
		"full_name":  "Budi Santoso",
		"department": "PKL Batch 1",
		"password":   "secret123",
		"role":       "Intern",
	})
	if wCreate.Code != http.StatusCreated {
		t.Fatalf("Expected 201 creating intern user, got %d: %s", wCreate.Code, wCreate.Body.String())
	}
	var createdUser models.User
	json.Unmarshal(wCreate.Body.Bytes(), &createdUser)

	// Intern can login
	wLogin := doJSONReq(r, http.MethodPost, "/api/auth/login", "", map[string]string{
		"username": "pkl_budi",
		"password": "secret123",
	})
	if wLogin.Code != http.StatusOK {
		t.Fatalf("Expected 200 on intern login, got %d", wLogin.Code)
	}
	var loginResp models.LoginResponse
	json.Unmarshal(wLogin.Body.Bytes(), &loginResp)

	// Admin deactivates the intern
	wDeact := doJSONReq(r, http.MethodPut, "/api/users/"+strconv.Itoa(int(createdUser.ID)), adminToken, map[string]interface{}{
		"is_active": false,
	})
	if wDeact.Code != http.StatusOK {
		t.Fatalf("Expected 200 deactivating intern, got %d", wDeact.Code)
	}

	// Existing JWT token must now be rejected immediately (401)
	if wMe := doJSONReq(r, http.MethodGet, "/api/auth/me", loginResp.Token, nil); wMe.Code != http.StatusUnauthorized {
		t.Fatalf("Expected 401 for deactivated intern's token, got %d", wMe.Code)
	}

	// Fresh login attempt must be rejected (403)
	if wReLogin := doJSONReq(r, http.MethodPost, "/api/auth/login", "", map[string]string{
		"username": "pkl_budi",
		"password": "secret123",
	}); wReLogin.Code != http.StatusForbidden {
		t.Fatalf("Expected 403 for deactivated intern login, got %d", wReLogin.Code)
	}
}

func TestInternIsolationAndExampleReadOnly(t *testing.T) {
	r := setupCompleteRouter(t)
	config.SeedInitialData()

	adminToken := generateNamedTestToken(t, "admin_tester", "Administrator")
	internAToken := generateNamedTestToken(t, "intern_a", "Intern")
	internBToken := generateNamedTestToken(t, "intern_b", "Intern")

	// Seed a server (Intern should be able to view it read-only, NOT create/delete)
	wSrv := doJSONReq(r, http.MethodPost, "/api/servers/", adminToken, map[string]string{
		"name":     "App-Server-01",
		"ip":       "10.10.1.5",
		"os":       "Ubuntu 22.04 (Go 1.22, Node 20)",
		"location": "DC Jakarta",
	})
	if wSrv.Code != http.StatusCreated {
		t.Fatalf("Failed creating server: %d", wSrv.Code)
	}

	// Intern CAN view servers (read-only)
	if w := doJSONReq(r, http.MethodGet, "/api/servers/", internAToken, nil); w.Code != http.StatusOK {
		t.Fatalf("Expected 200 for Intern reading servers, got %d", w.Code)
	}
	// Intern CANNOT create a server
	if w := doJSONReq(r, http.MethodPost, "/api/servers/", internAToken, map[string]string{
		"name": "Hack", "ip": "1.2.3.4", "os": "Linux", "location": "X",
	}); w.Code != http.StatusForbidden {
		t.Fatalf("Expected 403 for Intern creating server, got %d", w.Code)
	}

	// Admin creates a confidential company system
	wAdminSys := doJSONReq(r, http.MethodPost, "/api/systems/", adminToken, map[string]interface{}{
		"name":   "Company Payroll Core",
		"type":   "Go + Postgres",
		"links":  "https://payroll.internal",
		"status": "Active",
	})
	var adminSysResp struct{ System models.System `json:"system"` }
	json.Unmarshal(wAdminSys.Body.Bytes(), &adminSysResp)

	// Intern B creates their own PKL system
	wInternBSys := doJSONReq(r, http.MethodPost, "/api/systems/", internBToken, map[string]interface{}{
		"name":   "Proyek PKL Intern B",
		"type":   "Laravel",
		"links":  "https://pkl-b.local",
		"status": "Active",
	})
	if wInternBSys.Code != http.StatusCreated {
		t.Fatalf("Expected 201 for Intern B creating system, got %d: %s", wInternBSys.Code, wInternBSys.Body.String())
	}
	var internBSysResp struct{ System models.System `json:"system"` }
	json.Unmarshal(wInternBSys.Body.Bytes(), &internBSysResp)

	// Intern A creates their own PKL system
	wInternASys := doJSONReq(r, http.MethodPost, "/api/systems/", internAToken, map[string]interface{}{
		"name":   "Proyek PKL Intern A",
		"type":   "React + Go",
		"links":  "https://pkl-a.local",
		"status": "Active",
	})
	var internASysResp struct{ System models.System `json:"system"` }
	json.Unmarshal(wInternASys.Body.Bytes(), &internASysResp)

	// 1. Intern A lists systems -> must ONLY see Example system + Intern A's own system (2 total, NEVER Payroll or Intern B)
	wListA := doJSONReq(r, http.MethodGet, "/api/systems/", internAToken, nil)
	var listA []models.System
	json.Unmarshal(wListA.Body.Bytes(), &listA)
	if len(listA) != 2 {
		t.Fatalf("Expected Intern A to see exactly 2 systems (own + example), got %d", len(listA))
	}
	var exampleID uint
	for _, s := range listA {
		if s.ID == adminSysResp.System.ID || s.ID == internBSysResp.System.ID {
			t.Fatalf("DATA LEAK: Intern A saw restricted system: %s", s.Name)
		}
		if s.IsExample {
			exampleID = s.ID
		}
	}

	// 2. Direct GET/PUT/DELETE by Intern A on Admin's system & Intern B's system must return 403
	if w := doJSONReq(r, http.MethodGet, "/api/systems/"+strconv.Itoa(int(adminSysResp.System.ID)), internAToken, nil); w.Code != http.StatusForbidden {
		t.Fatalf("Expected 403 for Intern A reading Admin system, got %d", w.Code)
	}
	if w := doJSONReq(r, http.MethodGet, "/api/systems/"+strconv.Itoa(int(internBSysResp.System.ID)), internAToken, nil); w.Code != http.StatusForbidden {
		t.Fatalf("Expected 403 for Intern A reading Intern B system, got %d", w.Code)
	}
	if w := doJSONReq(r, http.MethodDelete, "/api/systems/"+strconv.Itoa(int(internBSysResp.System.ID)), internAToken, nil); w.Code != http.StatusForbidden {
		t.Fatalf("Expected 403 for Intern A deleting Intern B system, got %d", w.Code)
	}

	// 3. Intern A CAN read Example system & its docs, CANNOT modify/delete it or post docs to it
	if w := doJSONReq(r, http.MethodGet, "/api/systems/"+strconv.Itoa(int(exampleID)), internAToken, nil); w.Code != http.StatusOK {
		t.Fatalf("Expected 200 for Intern A reading example system, got %d", w.Code)
	}
	if w := doJSONReq(r, http.MethodPut, "/api/systems/"+strconv.Itoa(int(exampleID)), internAToken, map[string]string{"name": "Hacked"}); w.Code != http.StatusForbidden {
		t.Fatalf("Expected 403 for Intern A editing example system, got %d", w.Code)
	}
	if w := doJSONReq(r, http.MethodPost, "/api/systems/"+strconv.Itoa(int(exampleID))+"/documentations", internAToken, map[string]string{
		"title": "Spam", "category": "General", "content": "Nope",
	}); w.Code != http.StatusForbidden {
		t.Fatalf("Expected 403 for Intern A adding doc to example system, got %d", w.Code)
	}

	// 4. Intern A CAN add docs & notes to their own system
	wDocA := doJSONReq(r, http.MethodPost, "/api/systems/"+strconv.Itoa(int(internASysResp.System.ID))+"/documentations", internAToken, map[string]string{
		"title": "Docs Proyek A", "category": "Technical Flow", "content": "# Hello",
	})
	if wDocA.Code != http.StatusCreated {
		t.Fatalf("Expected 201 for Intern A adding doc to own system, got %d", wDocA.Code)
	}

	// 5. Global Search for "Payroll" as Intern A must NOT leak Admin's Payroll system
	wSearchA := doJSONReq(r, http.MethodGet, "/api/search?q=payroll", internAToken, nil)
	var searchRes controllers.GlobalSearchResponse
	json.Unmarshal(wSearchA.Body.Bytes(), &searchRes)
	if len(searchRes.Systems) != 0 {
		t.Fatalf("SEARCH LEAK: Intern A found Payroll in global search!")
	}

	// 6. Admin sees ALL systems (Example + Payroll + Intern A + Intern B = 4)
	wListAdmin := doJSONReq(r, http.MethodGet, "/api/systems/", adminToken, nil)
	var listAdmin []models.System
	json.Unmarshal(wListAdmin.Body.Bytes(), &listAdmin)
	if len(listAdmin) != 4 {
		t.Fatalf("Expected Admin to see all 4 systems, got %d", len(listAdmin))
	}
}
