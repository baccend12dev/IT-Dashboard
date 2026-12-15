package controllers

import (
	"backend/config"
	"backend/models"
	"backend/utils"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

func canModifyNote(note models.Note, userID uint, role string) bool {
	if role == "Viewer" {
		return false
	}
	if !utils.IsIntern(role) {
		return role == "Administrator" || role == "Developer"
	}
	// Intern editing system-linked note: must own the system & system must not be example
	if note.SystemId != nil {
		if note.System != nil {
			return utils.CanModifySystem(*note.System, userID, role)
		}
		var sys models.System
		if err := config.DB.First(&sys, *note.SystemId).Error; err != nil {
			return false
		}
		return utils.CanModifySystem(sys, userID, role)
	}
	// Standalone note: must be created by this intern
	return note.CreatedByID != nil && *note.CreatedByID == userID
}

// GetAllNotes retrieves notes visible to the current user
func GetAllNotes(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var notes []models.Note
	query := config.DB.Preload("System").Order("is_pinned DESC, created_at DESC")

	if utils.IsIntern(role) {
		visibleIDs := utils.VisibleSystemIDs(config.DB, userID)
		if len(visibleIDs) > 0 {
			query = query.Where("(system_id IN ?) OR (system_id IS NULL AND created_by_id = ?)", visibleIDs, userID)
		} else {
			query = query.Where("system_id IS NULL AND created_by_id = ?", userID)
		}
	}

	if c.Query("standalone") == "true" {
		query = query.Where("system_id IS NULL")
	} else if systemID := c.Query("system_id"); systemID != "" {
		query = query.Where("system_id = ?", systemID)
	}

	if label := c.Query("label"); label != "" {
		query = query.Where("label = ?", label)
	}

	if search := strings.TrimSpace(c.Query("search")); search != "" {
		pattern := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(title) LIKE ? OR LOWER(content) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(label) LIKE ?", pattern, pattern, pattern, pattern)
	}

	if err := query.Find(&notes).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil catatan"})
		return
	}

	c.JSON(http.StatusOK, notes)
}

// CreateGlobalNote creates either a standalone general note or a note linked to a system via system_id
func CreateGlobalNote(c *gin.Context) {
	userID, username, role := utils.GetAuthContext(c)

	var request models.CreateNoteRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
		return
	}

	var sysID *uint
	if request.SystemId != nil && *request.SystemId > 0 {
		var system models.System
		if err := config.DB.First(&system, *request.SystemId).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "System tidak ditemukan.",
			})
			return
		}
		if !utils.CanModifySystem(system, userID, role) {
			c.JSON(http.StatusForbidden, gin.H{
				"error": "Anda tidak memiliki izin menambahkan catatan ke sistem ini.",
			})
			return
		}
		sysID = request.SystemId
	}

	label := strings.TrimSpace(request.Label)
	if label == "" {
		label = "General"
	}

	var createdByID *uint
	if userID > 0 {
		idCopy := userID
		createdByID = &idCopy
	}

	note := models.Note{
		SystemId:    sysID,
		CreatedByID: createdByID,
		Title:       request.Title,
		Label:       label,
		Tags:        strings.TrimSpace(request.Tags),
		Content:     request.Content,
		Author:      username,
		IsPinned:    request.IsPinned,
	}

	if err := config.DB.Create(&note).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database"})
		return
	}

	config.DB.Preload("System").First(&note, note.ID)
	c.JSON(http.StatusCreated, note)
}

// GetNotesBySystemID retrieves notes for a specific system with visibility check
func GetNotesBySystemID(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)
	systemID := c.Param("id")

	var system models.System
	if err := config.DB.First(&system, systemID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "System tidak ditemukan"})
		return
	}
	if !utils.CanViewSystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses ke catatan sistem ini"})
		return
	}

	var notes []models.Note
	query := config.DB.Where("system_id = ?", systemID).Order("is_pinned DESC, created_at DESC")
	if label := c.Query("label"); label != "" {
		query = query.Where("label = ?", label)
	}

	if err := query.Find(&notes).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil catatan"})
		return
	}

	c.JSON(http.StatusOK, notes)
}

// CreateNote creates a new note attached to a system
func CreateNote(c *gin.Context) {
	userID, username, role := utils.GetAuthContext(c)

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
			"error": "System tidak ditemukan. Tidak bisa membuat catatan untuk sistem yang tidak ada.",
		})
		return
	}
	if !utils.CanModifySystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin menambahkan catatan ke sistem ini"})
		return
	}

	var request models.CreateNoteRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
		return
	}

	label := strings.TrimSpace(request.Label)
	if label == "" {
		label = "General"
	}

	var createdByID *uint
	if userID > 0 {
		idCopy := userID
		createdByID = &idCopy
	}

	note := models.Note{
		SystemId:    &systemID,
		CreatedByID: createdByID,
		Title:       request.Title,
		Label:       label,
		Tags:        strings.TrimSpace(request.Tags),
		Content:     request.Content,
		Author:      username,
		IsPinned:    request.IsPinned,
	}

	if err := config.DB.Create(&note).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database"})
		return
	}

	c.JSON(http.StatusCreated, note)
}

// UpdateNote updates a note with ownership verification
func UpdateNote(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var note models.Note
	id := c.Param("id")
	if err := config.DB.Preload("System").First(&note, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Catatan tidak ditemukan"})
		return
	}

	if !canModifyNote(note, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin mengubah catatan ini"})
		return
	}

	var request models.UpdateNoteRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
		return
	}

	updates := make(map[string]interface{})
	if request.Title != nil {
		updates["title"] = *request.Title
	}
	if request.Content != nil {
		updates["content"] = *request.Content
	}
	if request.Label != nil {
		lbl := strings.TrimSpace(*request.Label)
		if lbl == "" {
			lbl = "General"
		}
		updates["label"] = lbl
	}
	if request.Tags != nil {
		updates["tags"] = strings.TrimSpace(*request.Tags)
	}
	if request.IsPinned != nil {
		updates["is_pinned"] = *request.IsPinned
	}
	if request.ClearSystem {
		updates["system_id"] = nil
	} else if request.SystemId != nil {
		if *request.SystemId == 0 {
			updates["system_id"] = nil
		} else {
			var system models.System
			if err := config.DB.First(&system, *request.SystemId).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "System tidak ditemukan"})
				return
			}
			if !utils.CanModifySystem(system, userID, role) {
				c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin memindahkan catatan ke sistem ini"})
				return
			}
			updates["system_id"] = *request.SystemId
		}
	}

	if len(updates) > 0 {
		if err := config.DB.Model(&note).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui catatan di database"})
			return
		}
	}

	config.DB.Preload("System").First(&note, id)
	c.JSON(http.StatusOK, note)
}

// DeleteNote deletes a note with ownership verification
func DeleteNote(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var note models.Note
	id := c.Param("id")
	if err := config.DB.Preload("System").First(&note, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Catatan tidak ditemukan"})
		return
	}

	if !canModifyNote(note, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin menghapus catatan ini"})
		return
	}

	if err := config.DB.Delete(&note).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus catatan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Catatan deleted successfully",
		"id":      id,
	})
}
