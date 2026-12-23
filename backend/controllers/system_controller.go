package controllers

import (
	"backend/config"
	"backend/models"
	"backend/utils"
	"net/http"

	"github.com/gin-gonic/gin"
)

type systemCountRow struct {
	SystemId uint
	Count    int64
}

func populateSystemCounts(systems []models.System) {
	if len(systems) == 0 {
		return
	}

	var docCounts []systemCountRow
	config.DB.Model(&models.Documentation{}).Where("system_id IS NOT NULL").Select("system_id, count(*) as count").Group("system_id").Scan(&docCounts)
	docMap := make(map[uint]int64, len(docCounts))
	for _, row := range docCounts {
		docMap[row.SystemId] = row.Count
	}

	var noteCounts []systemCountRow
	config.DB.Model(&models.Note{}).Where("system_id IS NOT NULL").Select("system_id, count(*) as count").Group("system_id").Scan(&noteCounts)
	noteMap := make(map[uint]int64, len(noteCounts))
	for _, row := range noteCounts {
		noteMap[row.SystemId] = row.Count
	}

	var featCounts []systemCountRow
	config.DB.Model(&models.FeatureRequest{}).Select("system_id, count(*) as count").Group("system_id").Scan(&featCounts)
	featMap := make(map[uint]int64, len(featCounts))
	for _, row := range featCounts {
		featMap[row.SystemId] = row.Count
	}

	for i := range systems {
		systems[i].DocsCount = docMap[systems[i].ID]
		systems[i].NotesCount = noteMap[systems[i].ID]
		systems[i].FeaturesCount = featMap[systems[i].ID]
	}
}

// GetSystems retrieves systems scoped by role (Intern sees only own systems + example templates)
func GetSystems(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var systems []models.System
	query := config.DB.Preload("Server").Preload("CreatedBy")
	query = utils.ApplySystemReadScope(query, userID, role)

	if utils.IsIntern(role) {
		query = query.Order("is_example ASC, is_pinned DESC, updated_at DESC")
	} else {
		query = query.Order("is_pinned DESC, updated_at DESC")
	}

	query.Find(&systems)
	populateSystemCounts(systems)

	c.JSON(http.StatusOK, systems)
}

// GetSystemByID retrieves a single system with ownership verification for Intern
func GetSystemByID(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var system models.System
	id := c.Param("id")
	if err := config.DB.Preload("Server").Preload("CreatedBy").First(&system, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Id not found"})
		return
	}

	if !utils.CanViewSystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses untuk melihat sistem ini"})
		return
	}

	config.DB.Model(&models.Documentation{}).Where("system_id = ?", system.ID).Count(&system.DocsCount)
	config.DB.Model(&models.Note{}).Where("system_id = ?", system.ID).Count(&system.NotesCount)
	config.DB.Model(&models.FeatureRequest{}).Where("system_id = ?", system.ID).Count(&system.FeaturesCount)

	c.JSON(http.StatusOK, system)
}

// CreateSystem creates a new system and stamps created_by_id
func CreateSystem(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var request models.CreateSystemRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
		return
	}

	var serverID *uint
	if request.ServerId != nil && *request.ServerId > 0 {
		var server models.Server
		if err := config.DB.First(&server, *request.ServerId).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{
				"error":   "Server not found",
				"details": "Server dengan ID tersebut tidak tersedia di database",
			})
			return
		}
		serverID = request.ServerId
	}

	env := request.Environment
	if env == "" {
		env = "Production"
	}

	isExample := false
	if utils.IsAdmin(role) && request.IsExample != nil {
		isExample = *request.IsExample
	}

	var createdByID *uint
	if userID > 0 {
		idCopy := userID
		createdByID = &idCopy
	}

	system := models.System{
		Name:        request.Name,
		Type:        request.Type,
		Links:       request.Links,
		ExtraLinks:  request.ExtraLinks,
		ServerId:    serverID,
		CreatedByID: createdByID,
		IsExample:   isExample,
		Status:      request.Status,
		Category:    request.Category,
		Environment: env,
		Owner:       request.Owner,
		IsPinned:    request.IsPinned,
		Description: request.Description,
	}

	if err := config.DB.Create(&system).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to create system",
			"details": err.Error(),
		})
		return
	}

	config.DB.Preload("Server").Preload("CreatedBy").First(&system, system.ID)
	c.JSON(http.StatusCreated, gin.H{
		"message": "System created successfully",
		"system":  system,
	})
}

// UpdateSystem updates a system with ownership check for Intern
func UpdateSystem(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var system models.System
	id := c.Param("id")
	if err := config.DB.First(&system, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Id not found"})
		return
	}

	if !utils.CanModifySystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses untuk mengubah sistem ini"})
		return
	}

	var request models.UpdateSystemRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	updates := make(map[string]interface{})
	if request.Name != nil {
		updates["name"] = *request.Name
	}
	if request.Type != nil {
		updates["type"] = *request.Type
	}
	if request.Links != nil {
		updates["links"] = *request.Links
	}
	if request.ExtraLinks != nil {
		updates["extra_links"] = *request.ExtraLinks
	}
	if request.ClearServer {
		updates["server_id"] = nil
	} else if request.ServerId != nil {
		if *request.ServerId == 0 {
			updates["server_id"] = nil
		} else {
			var server models.Server
			if err := config.DB.First(&server, *request.ServerId).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "Server not found"})
				return
			}
			updates["server_id"] = *request.ServerId
		}
	}
	if utils.IsAdmin(role) && request.IsExample != nil {
		updates["is_example"] = *request.IsExample
	}
	if request.Status != nil {
		updates["status"] = *request.Status
	}
	if request.Category != nil {
		updates["category"] = *request.Category
	}
	if request.Environment != nil {
		updates["environment"] = *request.Environment
	}
	if request.Owner != nil {
		updates["owner"] = *request.Owner
	}
	if request.IsPinned != nil {
		updates["is_pinned"] = *request.IsPinned
	}
	if request.Description != nil {
		updates["description"] = *request.Description
	}

	if len(updates) > 0 {
		if err := config.DB.Model(&system).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update database"})
			return
		}
	}

	config.DB.Preload("Server").Preload("CreatedBy").First(&system, id)
	c.JSON(http.StatusOK, system)
}

// DeleteSystem deletes a system with ownership check for Intern
func DeleteSystem(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)

	var system models.System
	id := c.Param("id")
	if err := config.DB.First(&system, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Id not found"})
		return
	}

	if !utils.CanModifySystem(system, userID, role) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses untuk menghapus sistem ini"})
		return
	}

	if err := config.DB.Delete(&system).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete data"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Delete successfully",
		"id":      id,
	})
}
