package controllers

import (
	"backend/config"
	"backend/models"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

// GetAllDocumentations retrieves all documentation entries across all systems with optional filters
// @Summary      Get all documentations
// @Description  Get all documentations across systems with optional search, category, and system_id filters
// @Tags         documentations
// @Produce      json
// @Param        search     query     string  false  "Search keyword"
// @Param        category   query     string  false  "Filter by category"
// @Param        system_id  query     int     false  "Filter by system ID"
// @Success      200  {array}   models.Documentation
// @Router       /api/documentations [get]
func GetAllDocumentations(c *gin.Context) {
	var docs []models.Documentation
	query := config.DB.Preload("System").Order("is_pinned DESC, updated_at DESC")

	if systemID := c.Query("system_id"); systemID != "" {
		query = query.Where("system_id = ?", systemID)
	}
	if category := c.Query("category"); category != "" {
		query = query.Where("category = ?", category)
	}
	if search := strings.TrimSpace(c.Query("search")); search != "" {
		pattern := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(title) LIKE ? OR LOWER(content) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(category) LIKE ?", pattern, pattern, pattern, pattern)
	}

	if err := query.Find(&docs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data dokumentasi"})
		return
	}

	c.JSON(http.StatusOK, docs)
}

// GetDocumentationsBySystemID retrieves all documentation entries for a specific system (with optional category/search filter)
// @Summary      Get system documentations
// @Description  Get a list of documentations associated with a system ID, optionally filtered by category
// @Tags         documentations
// @Produce      json
// @Param        id        path      int     true   "System ID"
// @Param        category  query     string  false  "Optional category filter"
// @Success      200  {array}   models.Documentation
// @Failure      500  {object}  map[string]string "error: Gagal mengambil data dokumentasi"
// @Router       /api/systems/{id}/documentations [get]
func GetDocumentationsBySystemID(c *gin.Context) {
	systemID := c.Param("id")
	categoryQuery := c.Query("category")
	searchQuery := strings.TrimSpace(c.Query("search"))
	var docs []models.Documentation

	query := config.DB.Where("system_id = ?", systemID).Order("is_pinned DESC, updated_at DESC")
	if categoryQuery != "" {
		query = query.Where("category = ?", categoryQuery)
	}
	if searchQuery != "" {
		pattern := "%" + strings.ToLower(searchQuery) + "%"
		query = query.Where("LOWER(title) LIKE ? OR LOWER(content) LIKE ? OR LOWER(tags) LIKE ?", pattern, pattern, pattern)
	}

	if err := query.Find(&docs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data dokumentasi"})
		return
	}

	c.JSON(http.StatusOK, docs)
}

// GetDocumentationByID retrieves a single documentation record by ID
// @Summary      Get documentation by ID
// @Description  Get details of a single documentation entry by ID
// @Tags         documentations
// @Produce      json
// @Param        id   path      int  true  "Documentation ID"
// @Success      200  {object}  models.Documentation
// @Failure      404  {object}  map[string]string "error: Dokumentasi tidak ditemukan"
// @Router       /api/documentations/{id} [get]
func GetDocumentationByID(c *gin.Context) {
	var doc models.Documentation
	id := c.Param("id")

	if err := config.DB.Preload("System").First(&doc, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dokumentasi tidak ditemukan"})
		return
	}

	c.JSON(http.StatusOK, doc)
}

// CreateDocumentation creates a new documentation entry for a system
// @Summary      Create documentation
// @Description  Create a new documentation entry for a system
// @Tags         documentations
// @Accept       json
// @Produce      json
// @Param        id   path      int  true  "System ID"
// @Param        request body   models.CreateDocumentationRequest  true  "Documentation payload"
// @Success      201  {object}  models.Documentation
// @Failure      400  {object}  map[string]string "error: ID System tidak valid / Invalid payload / Kategori tidak valid"
// @Failure      404  {object}  map[string]string "error: System tidak ditemukan"
// @Failure      500  {object}  map[string]string "error: Gagal menyimpan ke database"
// @Router       /api/systems/{id}/documentations [post]
func CreateDocumentation(c *gin.Context) {
	systemIDStr := c.Param("id")
	val, err := strconv.ParseUint(systemIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID System tidak valid"})
		return
	}
	systemID := uint(val)

	// 1. Verify System exists
	var system models.System
	if err := config.DB.First(&system, systemID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "System tidak ditemukan. Tidak bisa membuat dokumentasi untuk sistem yang tidak ada.",
		})
		return
	}

	// 2. Bind JSON
	var request models.CreateDocumentationRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
		return
	}

	// 3. Validate Category (non-empty, max 100 chars)
	trimmedCategory := strings.TrimSpace(request.Category)
	if !models.IsValidDocumentationCategory(trimmedCategory) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Kategori dokumentasi harus diisi (maksimal 100 karakter)",
		})
		return
	}

	username := c.GetString("username")

	doc := models.Documentation{
		SystemId:  systemID,
		Title:     request.Title,
		Category:  trimmedCategory,
		Tags:      strings.TrimSpace(request.Tags),
		Content:   request.Content,
		Author:    username,
		UpdatedBy: username,
		IsPinned:  request.IsPinned,
	}

	// 4. Save to database
	if err := config.DB.Create(&doc).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database"})
		return
	}

	config.DB.Preload("System").First(&doc, doc.ID)
	c.JSON(http.StatusCreated, doc)
}

// UpdateDocumentation updates a documentation entry
// @Summary      Update documentation
// @Description  Update details of an existing documentation entry by ID
// @Tags         documentations
// @Accept       json
// @Produce      json
// @Param        id   path      int  true  "Documentation ID"
// @Param        request body   models.UpdateDocumentationRequest  true  "Documentation update fields"
// @Success      200  {object}  models.Documentation
// @Failure      400  {object}  map[string]string "error: Invalid payload / Kategori tidak valid"
// @Failure      404  {object}  map[string]string "error: Dokumentasi tidak ditemukan"
// @Failure      500  {object}  map[string]string "error: Gagal memperbarui database"
// @Router       /api/documentations/{id} [put]
func UpdateDocumentation(c *gin.Context) {
	var doc models.Documentation
	id := c.Param("id")

	if err := config.DB.First(&doc, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dokumentasi tidak ditemukan"})
		return
	}

	var request models.UpdateDocumentationRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if request.Category != "" && !models.IsValidDocumentationCategory(request.Category) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Kategori dokumentasi tidak valid (maksimal 100 karakter)",
		})
		return
	}

	updates := make(map[string]interface{})
	if request.Title != "" {
		updates["title"] = request.Title
	}
	if request.Category != "" {
		updates["category"] = strings.TrimSpace(request.Category)
	}
	if request.Tags != nil {
		updates["tags"] = strings.TrimSpace(*request.Tags)
	}
	if request.Content != "" {
		updates["content"] = request.Content
	}
	if request.IsPinned != nil {
		updates["is_pinned"] = *request.IsPinned
	}
	if username := c.GetString("username"); username != "" {
		updates["updated_by"] = username
	}

	if len(updates) > 0 {
		if err := config.DB.Model(&doc).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui database"})
			return
		}
	}

	config.DB.Preload("System").First(&doc, id)
	c.JSON(http.StatusOK, doc)
}

// DeleteDocumentation deletes a documentation entry
// @Summary      Delete documentation
// @Description  Delete a documentation entry from database by ID
// @Tags         documentations
// @Produce      json
// @Param        id   path      int  true  "Documentation ID"
// @Success      200  {object}  map[string]string "message: Dokumentasi deleted successfully"
// @Failure      404  {object}  map[string]string "error: Dokumentasi tidak ditemukan"
// @Failure      500  {object}  map[string]string "error: Gagal menghapus dokumentasi"
// @Router       /api/documentations/{id} [delete]
func DeleteDocumentation(c *gin.Context) {
	var doc models.Documentation
	id := c.Param("id")

	if err := config.DB.First(&doc, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dokumentasi tidak ditemukan"})
		return
	}

	if err := config.DB.Delete(&doc).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus dokumentasi"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Dokumentasi deleted successfully",
		"id":      id,
	})
}
