package controllers

import (
	"backend/config"
	"backend/models"
	"backend/utils"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func visibleDocuments(userID uint, role string) *gorm.DB {
	query := config.DB.Model(&models.Documentation{}).Preload("System").Preload("Server")
	if utils.IsIntern(role) {
		systems := utils.ApplySystemReadScope(config.DB.Model(&models.System{}), userID, role).Select("id")
		query = query.Where("(server_id IS NOT NULL OR system_id IN (?))", systems)
	}
	return query
}

func canModifyDocument(doc models.Documentation, userID uint, role string) bool {
	if doc.ServerId != nil {
		return role == "Administrator" || role == "Developer"
	}
	return doc.System != nil && utils.CanModifySystem(*doc.System, userID, role)
}

func GetServerDocumentations(c *gin.Context) {
	var server models.Server
	if config.DB.Where("id = ?", c.Param("id")).First(&server).Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Server tidak ditemukan"})
		return
	}
	var docs []models.Documentation
	if err := config.DB.Preload("Server").Where("server_id = ?", server.ID).Order("is_pinned DESC, updated_at DESC").Find(&docs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil dokumentasi server"})
		return
	}
	c.JSON(http.StatusOK, docs)
}

func CreateServerDocumentation(c *gin.Context) {
	var server models.Server
	if config.DB.Where("id = ?", c.Param("id")).First(&server).Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Server tidak ditemukan"})
		return
	}
	saveNewDocumentation(c, models.Documentation{ServerId: &server.ID})
}

// GetAllDocumentations retrieves documentation entries across visible systems
func GetAllDocumentations(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var docs []models.Documentation
	query := visibleDocuments(userID, role).Order("is_pinned DESC, updated_at DESC")

	if serverID := c.Query("server_id"); serverID != "" {
		query = query.Where("server_id = ?", serverID)
	}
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

// GetDocumentationsBySystemID retrieves all documentation entries for a specific system
func GetDocumentationsBySystemID(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)
	systemID := c.Param("id")

	var system models.System
	if err := config.DB.First(&system, systemID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "System tidak ditemukan"})
		return
	}
	if !utils.CanViewSystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses ke dokumentasi sistem ini"})
		return
	}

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
func GetDocumentationByID(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var doc models.Documentation
	id := c.Param("id")

	if err := config.DB.Preload("System").Preload("Server").First(&doc, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dokumentasi tidak ditemukan"})
		return
	}

	if doc.System != nil && !utils.CanViewSystem(*doc.System, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses ke dokumentasi ini"})
		return
	}

	c.JSON(http.StatusOK, doc)
}

// CreateDocumentation creates a new documentation entry for a system
func CreateDocumentation(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	systemIDStr := c.Param("id")
	val, err := strconv.ParseUint(systemIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID System tidak valid"})
		return
	}
	systemID := uint(val)

	var system models.System
	if err := config.DB.First(&system, systemID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "System tidak ditemukan. Tidak bisa membuat dokumentasi untuk sistem yang tidak ada.",
		})
		return
	}

	if !utils.CanModifySystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin menambah dokumentasi pada sistem ini"})
		return
	}

	saveNewDocumentation(c, models.Documentation{SystemId: &systemID})
}

func saveNewDocumentation(c *gin.Context, doc models.Documentation) {
	userID, username, _ := utils.GetAuthContext(c)
	var request models.CreateDocumentationRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
		return
	}

	trimmedCategory := strings.TrimSpace(request.Category)
	if !models.IsValidDocumentationCategory(trimmedCategory) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Kategori dokumentasi harus diisi (maksimal 100 karakter)",
		})
		return
	}

	if userID > 0 {
		doc.CreatedByID = &userID
	}
	doc.Title = request.Title
	doc.Category = trimmedCategory
	doc.Tags = strings.TrimSpace(request.Tags)
	doc.Content = request.Content
	doc.Author = username
	doc.UpdatedBy = username
	doc.IsPinned = request.IsPinned

	if err := config.DB.Create(&doc).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database"})
		return
	}

	config.DB.Preload("System").Preload("Server").First(&doc, doc.ID)
	c.JSON(http.StatusCreated, doc)
}

// UpdateDocumentation updates a documentation entry
func UpdateDocumentation(c *gin.Context) {
	userID, username, role := utils.GetAuthContext(c)

	var doc models.Documentation
	id := c.Param("id")
	if err := config.DB.Preload("System").Preload("Server").First(&doc, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dokumentasi tidak ditemukan"})
		return
	}

	if !canModifyDocument(doc, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin mengubah dokumentasi ini"})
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
	if username != "" {
		updates["updated_by"] = username
	}

	if len(updates) > 0 {
		if err := config.DB.Model(&doc).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui database"})
			return
		}
	}

	config.DB.Preload("System").Preload("Server").First(&doc, id)
	c.JSON(http.StatusOK, doc)
}

// DeleteDocumentation deletes a documentation entry
func DeleteDocumentation(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var doc models.Documentation
	id := c.Param("id")
	if err := config.DB.Preload("System").Preload("Server").First(&doc, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Dokumentasi tidak ditemukan"})
		return
	}

	if !canModifyDocument(doc, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin menghapus dokumentasi ini"})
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
