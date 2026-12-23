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

func setupDocumentationTestDB(t *testing.T) {
	gin.SetMode(gin.TestMode)

	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("Failed to connect to test database: %v", err)
	}

	err = db.AutoMigrate(&models.Server{}, &models.System{}, &models.Documentation{}, &models.User{})
	if err != nil {
		t.Fatalf("Failed to run migrations: %v", err)
	}

	config.DB = db
}

func TestGetDocumentationsBySystemID(t *testing.T) {
	setupDocumentationTestDB(t)

	system := models.System{Name: "Portal HRD"}
	config.DB.Create(&system)

	docs := []models.Documentation{
		{SystemId: &system.ID, Title: "Flow Bisnis Cuti", Category: "Business Flow", Content: "Diagram flow cuti karyawan"},
		{SystemId: &system.ID, Title: "Panduan Deploy", Category: "Deployment Guide", Content: "Langkah build & deploy"},
	}
	for _, doc := range docs {
		config.DB.Create(&doc)
	}

	r := gin.Default()
	routes.SetupDocumentationRoutes(r)

	token := generateTestToken(t, "Viewer")

	// Test case 1: List all for system
	req, _ := http.NewRequest(http.MethodGet, "/api/systems/"+strconv.Itoa(int(system.ID))+"/documentations", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected status code 200, got %d", w.Code)
	}

	var returnedDocs []models.Documentation
	json.Unmarshal(w.Body.Bytes(), &returnedDocs)
	if len(returnedDocs) != 2 {
		t.Errorf("Expected 2 documentations, got %d", len(returnedDocs))
	}
}

func TestGetDocumentationByID(t *testing.T) {
	setupDocumentationTestDB(t)

	system := models.System{Name: "Portal HRD"}
	config.DB.Create(&system)

	doc := models.Documentation{SystemId: &system.ID, Title: "Database Schema", Category: "Database Documentation", Content: "Table list"}
	config.DB.Create(&doc)

	r := gin.Default()
	routes.SetupDocumentationRoutes(r)

	token := generateTestToken(t, "Viewer")

	// Case 1: Success fetch
	req, _ := http.NewRequest(http.MethodGet, "/api/documentations/"+strconv.Itoa(int(doc.ID)), nil)
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected status 200, got %d", w.Code)
	}
}

func TestCreateDocumentation(t *testing.T) {
	setupDocumentationTestDB(t)

	system := models.System{Name: "Portal HRD"}
	config.DB.Create(&system)

	r := gin.Default()
	routes.SetupDocumentationRoutes(r)

	tokenDev := generateTestToken(t, "Developer")

	// Case 1: Success creation
	payload := models.CreateDocumentationRequest{
		Title:    "API List",
		Category: "API Documentation",
		Content:  "List of REST APIs",
	}
	bodyBytes, _ := json.Marshal(payload)
	req, _ := http.NewRequest(http.MethodPost, "/api/systems/"+strconv.Itoa(int(system.ID))+"/documentations", bytes.NewBuffer(bodyBytes))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenDev)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusCreated {
		t.Errorf("Expected status code 201, got %d", w.Code)
	}

	// Case 2: Unauthorized (Viewer role trying to create)
	tokenViewer := generateTestToken(t, "Viewer")
	wUnauth := httptest.NewRecorder()
	reqUnauth, _ := http.NewRequest(http.MethodPost, "/api/systems/"+strconv.Itoa(int(system.ID))+"/documentations", bytes.NewBuffer(bodyBytes))
	reqUnauth.Header.Set("Content-Type", "application/json")
	reqUnauth.Header.Set("Authorization", "Bearer "+tokenViewer)
	r.ServeHTTP(wUnauth, reqUnauth)

	if wUnauth.Code != http.StatusForbidden {
		t.Errorf("Expected status code 403 Forbidden for Viewer role, got %d", wUnauth.Code)
	}
}

func TestUpdateDocumentation(t *testing.T) {
	setupDocumentationTestDB(t)

	system := models.System{Name: "Portal HRD"}
	config.DB.Create(&system)

	doc := models.Documentation{SystemId: &system.ID, Title: "Draft Panduan", Category: "User Manual", Content: "Draft content"}
	config.DB.Create(&doc)

	r := gin.Default()
	routes.SetupDocumentationRoutes(r)

	tokenDev := generateTestToken(t, "Developer")

	// Case 1: Success update
	updatePayload := map[string]interface{}{
		"title":    "Panduan Penggunaan Akhir",
		"category": "User Manual",
		"content":  "Final content",
	}
	bodyBytes, _ := json.Marshal(updatePayload)
	req, _ := http.NewRequest(http.MethodPut, "/api/documentations/"+strconv.Itoa(int(doc.ID)), bytes.NewBuffer(bodyBytes))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenDev)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected status 200, got %d", w.Code)
	}
}

func TestDeleteDocumentation(t *testing.T) {
	setupDocumentationTestDB(t)

	system := models.System{Name: "Portal HRD"}
	config.DB.Create(&system)

	doc := models.Documentation{SystemId: &system.ID, Title: "To Delete", Category: "Technical Flow", Content: "Temp documentation"}
	config.DB.Create(&doc)

	r := gin.Default()
	routes.SetupDocumentationRoutes(r)

	tokenDev := generateTestToken(t, "Developer")

	// Case 1: Success deletion
	req, _ := http.NewRequest(http.MethodDelete, "/api/documentations/"+strconv.Itoa(int(doc.ID)), nil)
	req.Header.Set("Authorization", "Bearer "+tokenDev)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected status code 200, got %d", w.Code)
	}
}

func TestServerDocumentLifecycleAndVisibility(t *testing.T) {
	r := setupFullTestDB(t)
	dev := generateTestToken(t, "Developer")
	intern := generateTestToken(t, "Intern")
	viewer := generateTestToken(t, "Viewer")
	server := models.Server{Name: "Backup node"}
	system := models.System{Name: "Private site"}
	for _, row := range []interface{}{&server, &system} {
		if err := config.DB.Create(row).Error; err != nil {
			t.Fatal(err)
		}
	}
	if server.ID != system.ID {
		t.Fatal("fixture requires overlapping IDs")
	}

	call := func(method, path, token string, payload interface{}, status int, result interface{}) {
		t.Helper()
		w := doJSONReq(r, method, path, token, payload)
		if w.Code != status {
			t.Fatalf("%s %s: got %d, want %d: %s", method, path, w.Code, status, w.Body.String())
		}
		if result != nil {
			if err := json.Unmarshal(w.Body.Bytes(), result); err != nil {
				t.Fatal(err)
			}
		}
	}
	payload := map[string]string{"title": "Runbook", "content": "# Access", "category": "Operations"}
	const collection = "/api/servers/1/documentations"
	var first, second models.Documentation
	call("POST", "/api/systems/1/documentations", dev, payload, 201, nil)
	call("POST", collection, dev, payload, 201, &first)
	call("POST", collection, dev, payload, 201, &second)
	path := "/api/documentations/" + strconv.Itoa(int(second.ID))
	call("PUT", path, dev, map[string]interface{}{"title": "Pinned runbook", "is_pinned": true}, 200, nil)
	for _, token := range []string{viewer, intern} {
		var docs []models.Documentation
		call("GET", collection, token, nil, 200, &docs)
		if len(docs) != 2 || docs[0].ID != second.ID || !docs[0].IsPinned {
			t.Fatalf("unexpected server docs: %+v", docs)
		}
		var doc models.Documentation
		call("GET", path, token, nil, 200, &doc)
		if doc.Title != "Pinned runbook" || doc.Server == nil || doc.Server.Name != server.Name || doc.SystemId != nil {
			t.Fatalf("wrong document: %+v", doc)
		}
		call("POST", collection, token, payload, 403, nil)
		call("PUT", path, token, payload, 403, nil)
		call("DELETE", path, token, nil, 403, nil)
	}
	var docs []models.Documentation
	var search controllers.GlobalSearchResponse
	var stats controllers.DashboardStatsResponse
	call("GET", "/api/documentations", intern, nil, 200, &docs)
	call("GET", "/api/search?q=runbook", intern, nil, 200, &search)
	call("GET", "/api/dashboard/stats", intern, nil, 200, &stats)
	if stats.TotalDocumentations != 2 {
		t.Fatal(stats.TotalDocumentations)
	}
	for _, list := range [][]models.Documentation{docs, search.Documentations, stats.RecentDocs} {
		if len(list) != 2 {
			t.Fatal(list)
		}
		for _, doc := range list {
			if doc.Server == nil || doc.Server.ID != server.ID {
				t.Fatal(doc)
			}
		}
	}
	call("DELETE", "/api/servers/1", dev, nil, 409, nil)
	call("DELETE", path, dev, nil, 200, nil)
	call("DELETE", "/api/documentations/"+strconv.Itoa(int(first.ID)), dev, nil, 200, nil)
	call("DELETE", "/api/servers/1", dev, nil, 200, nil)
}

func TestMigrateExistingSystemDocument(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	if err := db.AutoMigrate(&models.System{}, &models.Server{}); err != nil {
		t.Fatal(err)
	}
	system := models.System{Name: "Existing system"}
	if err := db.Create(&system).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("CREATE TABLE documentations (id integer primary key, system_id integer, title text, content text)").Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("INSERT INTO documentations VALUES (27, ?, 'Guide', 'Original text')", system.ID).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.AutoMigrate(&models.Documentation{}); err != nil {
		t.Fatal(err)
	}
	var doc models.Documentation
	if err := db.Preload("System").First(&doc, 27).Error; err != nil {
		t.Fatal(err)
	}
	if doc.ServerId != nil || doc.System == nil || doc.System.ID != system.ID || doc.Content != "Original text" {
		t.Fatal(doc)
	}
	for _, invalid := range []models.Documentation{{}, {SystemId: &system.ID, ServerId: &system.ID}} {
		if db.Create(&invalid).Error == nil {
			t.Fatal("accepted invalid document owner")
		}
	}
}
