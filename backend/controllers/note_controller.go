package controllers

import (
	"backend/config"
	"backend/models"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

// GetAllNotes retrieves all notes (both system-linked and standalone general notes)
// @Summary      Get all notes
// @Description  Get all notes across systems and standalone general notes with optional filters
// @Tags         notes
// @Produce      json
// @Param        system_id   query     int     false  "Filter by system ID"
// @Param        standalone  query     bool    false  "If true, return only general/standalone notes"
// @Param        label       query     string  false  "Filter by label"
// @Param        search      query     string  false  "Search keyword"
// @Success      200  {array}   models.Note
// @Router       /api/notes [get]
func GetAllNotes(c *gin.Context) {
	var notes []models.Note
	query := config.DB.Preload("System").Order("is_pinned DESC, created_at DESC")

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
// @Summary      Create a note (standalone or system-linked)
// @Description  Create a general standalone note or attach it to a system via optional system_id
// @Tags         notes
// @Accept       json
// @Produce      json
// @Param        request body   models.CreateNoteRequest  true  "Note payload"
// @Success      201  {object}  models.Note
// @Router       /api/notes [post]
func CreateGlobalNote(c *gin.Context) {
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
		sysID = request.SystemId
	}

	label := strings.TrimSpace(request.Label)
	if label == "" {
		label = "General"
	}

	note := models.Note{
		SystemId: sysID,
		Title:    request.Title,
		Label:    label,
		Tags:     strings.TrimSpace(request.Tags),
		Content:  request.Content,
		Author:   c.GetString("username"),
		IsPinned: request.IsPinned,
	}

	if err := config.DB.Create(&note).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database"})
		return
	}

	config.DB.Preload("System").First(&note, note.ID)
	c.JSON(http.StatusCreated, note)
}

// GetNotesBySystemID godoc
// @Summary      Get notes by system ID
// @Description  Get a list of notes associated with a specific system
// @Tags         notes
// @Produce      json
// @Param        id   path      int  true  "System ID"
// @Success      200  {array}   models.Note
// @Failure      500  {object}  map[string]string "error: Gagal mengambil catatan"
// @Router       /api/systems/{id}/notes [get]
func GetNotesBySystemID(c *gin.Context) {
	systemID := c.Param("id")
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

// CreateNote godoc
// @Summary      Create a new note
// @Description  Create a new note for a system
// @Tags         notes
// @Accept       json
// @Produce      json
// @Param        id   path      int  true  "System ID"
// @Param        request body   models.CreateNoteRequest  true  "Note content payload"
// @Success      201  {object}  models.Note
// @Failure      400  {object}  map[string]string "error: ID System tidak valid / Invalid request body"
// @Failure      404  {object}  map[string]string "error: System tidak ditemukan"
// @Failure      500  {object}  map[string]string "error: Gagal menyimpan ke database"
// @Router       /api/systems/{id}/notes [post]
func CreateNote(c *gin.Context) {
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

	note := models.Note{
		SystemId: &systemID,
		Title:    request.Title,
		Label:    label,
		Tags:     strings.TrimSpace(request.Tags),
		Content:  request.Content,
		Author:   c.GetString("username"),
		IsPinned: request.IsPinned,
	}

	if err := config.DB.Create(&note).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database"})
		return
	}

	c.JSON(http.StatusCreated, note)
}

// UpdateNote updates a note's details by ID
// @Summary      Update a note
// @Description  Update details of an existing note record by note ID
// @Tags         notes
// @Accept       json
// @Produce      json
// @Param        id   path      int  true  "Note ID"
// @Param        request body   models.UpdateNoteRequest  true  "Note update payload"
// @Success      200  {object}  models.Note
// @Failure      400  {object}  map[string]string "error: Invalid request body"
// @Failure      404  {object}  map[string]string "error: Catatan tidak ditemukan"
// @Failure      500  {object}  map[string]string "error: Gagal memperbarui catatan di database"
// @Router       /api/notes/{id} [put]
func UpdateNote(c *gin.Context) {
	var note models.Note
	id := c.Param("id")

	if err := config.DB.First(&note, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Catatan tidak ditemukan"})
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

// DeleteNote deletes a note by ID
// @Summary      Delete a note
// @Description  Delete a note record from database by note ID
// @Tags         notes
// @Produce      json
// @Param        id   path      int  true  "Note ID"
// @Success      200  {object}  map[string]string "message: Catatan deleted successfully"
// @Failure      404  {object}  map[string]string "error: Catatan tidak ditemukan"
// @Failure      500  {object}  map[string]string "error: Gagal menghapus catatan"
// @Router       /api/notes/{id} [delete]
func DeleteNote(c *gin.Context) {
	var note models.Note
	id := c.Param("id")

	if err := config.DB.First(&note, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Catatan tidak ditemukan"})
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

