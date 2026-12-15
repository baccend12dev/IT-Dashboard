package controllers_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"backend/config"
	"backend/controllers"
	"backend/models"
	"backend/routes"

	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

func setupFullTestDB(t *testing.T) *gin.Engine {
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
	routes.SetupServerRoutes(r)
	routes.SetupSystemRoutes(r)
	routes.SetupDocumentationRoutes(r)
	routes.SetupNoteRoutes(r)
	routes.SetupFeatureRequestRoutes(r)
	routes.SetupSearchRoutes(r)
	return r
}

func TestEnhancedFeatures_SystemsDocsNotesSearchStats(t *testing.T) {
	r := setupFullTestDB(t)
	tokenDev := generateTestToken(t, "Developer")

	// 1. Create a system WITHOUT server (cloud/SaaS web) + rich fields
	sysPayload := map[string]interface{}{
		"name":        "Company Landing Page",
		"type":        "Next.js + Vercel",
		"links":       "https://company.example.com",
		"extra_links": `[{"label":"GitHub","url":"https://github.com/org/web"}]`,
		"status":      "Active",
		"category":    "Public Web",
		"environment": "Production",
		"owner":       "Frontend Team",
		"is_pinned":   true,
		"description": "Main marketing website hosted on Vercel cloud.",
	}
	sysBytes, _ := json.Marshal(sysPayload)
	reqSys, _ := http.NewRequest(http.MethodPost, "/api/systems/", bytes.NewBuffer(sysBytes))
	reqSys.Header.Set("Content-Type", "application/json")
	reqSys.Header.Set("Authorization", "Bearer "+tokenDev)
	wSys := httptest.NewRecorder()
	r.ServeHTTP(wSys, reqSys)

	if wSys.Code != http.StatusCreated {
		t.Fatalf("Expected 201 creating system without server, got %d: %s", wSys.Code, wSys.Body.String())
	}

	var sysResp struct {
		System models.System `json:"system"`
	}
	json.Unmarshal(wSys.Body.Bytes(), &sysResp)
	if sysResp.System.ID == 0 || !sysResp.System.IsPinned || sysResp.System.Owner != "Frontend Team" {
		t.Fatalf("Unexpected created system: %+v", sysResp.System)
	}

	// 2. Create documentation with custom category and tags
	docPayload := map[string]interface{}{
		"title":     "Cloudflare DNS & SSL Setup",
		"category":  "Infrastructure & DNS",
		"tags":      "dns,ssl,cloudflare",
		"content":   "# DNS Setup\n\nConfigure A record and proxy.",
		"is_pinned": true,
	}
	docBytes, _ := json.Marshal(docPayload)
	reqDoc, _ := http.NewRequest(http.MethodPost, "/api/systems/1/documentations", bytes.NewBuffer(docBytes))
	reqDoc.Header.Set("Content-Type", "application/json")
	reqDoc.Header.Set("Authorization", "Bearer "+tokenDev)
	wDoc := httptest.NewRecorder()
	r.ServeHTTP(wDoc, reqDoc)

	if wDoc.Code != http.StatusCreated {
		t.Fatalf("Expected 201 creating doc with custom category, got %d: %s", wDoc.Code, wDoc.Body.String())
	}

	// 3. Fetch global documentations list
	reqAllDocs, _ := http.NewRequest(http.MethodGet, "/api/documentations?search=cloudflare", nil)
	reqAllDocs.Header.Set("Authorization", "Bearer "+tokenDev)
	wAllDocs := httptest.NewRecorder()
	r.ServeHTTP(wAllDocs, reqAllDocs)
	if wAllDocs.Code != http.StatusOK {
		t.Fatalf("Expected 200 on global docs, got %d", wAllDocs.Code)
	}
	var allDocs []models.Documentation
	json.Unmarshal(wAllDocs.Body.Bytes(), &allDocs)
	if len(allDocs) != 1 || allDocs[0].Author != "test_Developer" {
		t.Fatalf("Expected 1 doc authored by test_Developer, got %+v", allDocs)
	}

	// 4. Create standalone/global note (no system_id)
	notePayload := map[string]interface{}{
		"title":     "SSH Bastion Cheat Sheet",
		"label":     "Config",
		"tags":      "ssh,linux",
		"content":   "```bash\nssh -J bastion prod\n```",
		"is_pinned": true,
	}
	noteBytes, _ := json.Marshal(notePayload)
	reqNote, _ := http.NewRequest(http.MethodPost, "/api/notes", bytes.NewBuffer(noteBytes))
	reqNote.Header.Set("Content-Type", "application/json")
	reqNote.Header.Set("Authorization", "Bearer "+tokenDev)
	wNote := httptest.NewRecorder()
	r.ServeHTTP(wNote, reqNote)
	if wNote.Code != http.StatusCreated {
		t.Fatalf("Expected 201 creating standalone note, got %d: %s", wNote.Code, wNote.Body.String())
	}

	// 5. Fetch standalone notes only
	reqStandalone, _ := http.NewRequest(http.MethodGet, "/api/notes?standalone=true", nil)
	reqStandalone.Header.Set("Authorization", "Bearer "+tokenDev)
	wStandalone := httptest.NewRecorder()
	r.ServeHTTP(wStandalone, reqStandalone)
	var standaloneNotes []models.Note
	json.Unmarshal(wStandalone.Body.Bytes(), &standaloneNotes)
	if len(standaloneNotes) != 1 || standaloneNotes[0].SystemId != nil {
		t.Fatalf("Expected 1 standalone note, got %+v", standaloneNotes)
	}

	// 6. Test Dashboard Stats
	reqStats, _ := http.NewRequest(http.MethodGet, "/api/dashboard/stats", nil)
	reqStats.Header.Set("Authorization", "Bearer "+tokenDev)
	wStats := httptest.NewRecorder()
	r.ServeHTTP(wStats, reqStats)
	if wStats.Code != http.StatusOK {
		t.Fatalf("Expected 200 on stats, got %d", wStats.Code)
	}
	var stats controllers.DashboardStatsResponse
	json.Unmarshal(wStats.Body.Bytes(), &stats)
	if stats.TotalSystems != 1 || stats.TotalDocumentations != 1 || stats.TotalNotes != 1 {
		t.Fatalf("Unexpected stats counts: %+v", stats)
	}

	// 7. Test Global Search
	reqSearch, _ := http.NewRequest(http.MethodGet, "/api/search?q=bastion", nil)
	reqSearch.Header.Set("Authorization", "Bearer "+tokenDev)
	wSearch := httptest.NewRecorder()
	r.ServeHTTP(wSearch, reqSearch)
	if wSearch.Code != http.StatusOK {
		t.Fatalf("Expected 200 on search, got %d", wSearch.Code)
	}
	var searchRes controllers.GlobalSearchResponse
	json.Unmarshal(wSearch.Body.Bytes(), &searchRes)
	if len(searchRes.Notes) != 1 {
		t.Fatalf("Expected 1 note from global search, got %d", len(searchRes.Notes))
	}
}
