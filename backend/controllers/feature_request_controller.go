package controllers

import (
	"backend/config"
	"backend/models"
	"backend/utils"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

// GetFeatureRequestsBySystemID retrieves all feature requests for a specific system
func GetFeatureRequestsBySystemID(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)
	systemID := c.Param("id")

	var system models.System
	if err := config.DB.First(&system, systemID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "System tidak ditemukan"})
		return
	}
	if !utils.CanViewSystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses ke feature request sistem ini"})
		return
	}

	var featureRequests []models.FeatureRequest
	if err := config.DB.Where("system_id = ?", systemID).Find(&featureRequests).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data feature request"})
		return
	}

	c.JSON(http.StatusOK, featureRequests)
}

// CreateFeatureRequest creates a new feature request for a system
func CreateFeatureRequest(c *gin.Context) {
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
			"error": "System tidak ditemukan. Tidak bisa membuat request fitur untuk sistem yang tidak ada.",
		})
		return
	}
	if !utils.CanModifySystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin menambahkan feature request pada sistem ini"})
		return
	}

	var request models.CreateFeatureRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
		return
	}

	var createdByID *uint
	if userID > 0 {
		idCopy := userID
		createdByID = &idCopy
	}

	featureRequest := models.FeatureRequest{
		SystemId:    systemID,
		CreatedByID: createdByID,
		Title:       request.Title,
		Description: request.Description,
		Status:      "Pending",
	}

	if err := config.DB.Create(&featureRequest).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ke database"})
		return
	}

	c.JSON(http.StatusCreated, featureRequest)
}

// UpdateFeatureRequest updates a feature request
func UpdateFeatureRequest(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var featureRequest models.FeatureRequest
	id := c.Param("id")
	if err := config.DB.Preload("System").First(&featureRequest, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Feature Request tidak ditemukan"})
		return
	}

	if featureRequest.System != nil && !utils.CanModifySystem(*featureRequest.System, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin mengubah feature request ini"})
		return
	}

	var request models.UpdateFeatureRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	updates := make(map[string]interface{})
	if request.Title != "" {
		updates["title"] = request.Title
	}
	if request.Description != "" {
		updates["description"] = request.Description
	}
	if request.Status != "" {
		updates["status"] = request.Status
	}

	if len(updates) > 0 {
		if err := config.DB.Model(&featureRequest).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui database"})
			return
		}
	}

	config.DB.First(&featureRequest, id)
	c.JSON(http.StatusOK, featureRequest)
}

// DeleteFeatureRequest deletes a feature request by ID
func DeleteFeatureRequest(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var featureRequest models.FeatureRequest
	id := c.Param("id")
	if err := config.DB.Preload("System").First(&featureRequest, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Feature Request tidak ditemukan"})
		return
	}

	if featureRequest.System != nil && !utils.CanModifySystem(*featureRequest.System, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki izin menghapus feature request ini"})
		return
	}

	if err := config.DB.Delete(&featureRequest).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Feature Request deleted successfully",
		"id":      id,
	})
}

// GetPendingFeatureRequests retrieves all pending feature requests across visible systems
func GetPendingFeatureRequests(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var featureRequests []models.FeatureRequest
	query := config.DB.Preload("System").Where("status = ?", "Pending")

	if utils.IsIntern(role) {
		visibleIDs := utils.VisibleSystemIDs(config.DB, userID)
		if len(visibleIDs) == 0 {
			c.JSON(http.StatusOK, []models.FeatureRequest{})
			return
		}
		query = query.Where("system_id IN ?", visibleIDs)
	}

	if err := query.Find(&featureRequests).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data pending requests"})
		return
	}

	c.JSON(http.StatusOK, featureRequests)
}
