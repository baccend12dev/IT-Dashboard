package controllers

import (
	"backend/config"
	"backend/models"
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
	config.DB.Model(&models.Documentation{}).Select("system_id, count(*) as count").Group("system_id").Scan(&docCounts)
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

// GetSystems godoc
// @Summary      Get all systems
// @Description  Get a list of all systems with preloaded server and resource counts
// @Tags         systems
// @Produce      json
// @Success      200  {array}   models.System
// @Router       /api/systems [get]
func GetSystems(c *gin.Context) {
	var systems []models.System
	config.DB.Preload("Server").Order("is_pinned DESC, updated_at DESC").Find(&systems)
	populateSystemCounts(systems)

	c.JSON(http.StatusOK, systems)
}

// GetSystemByID godoc
// @Summary      Get system by ID
// @Description  Get detailed information of a system including server
// @Tags         systems
// @Produce      json
// @Param        id   path      int  true  "System ID"
// @Success      200  {object}  models.System
// @Failure      404  {object}  map[string]string "error: Id not found"
// @Router       /api/systems/{id} [get]
func GetSystemByID(c *gin.Context) {
	var system models.System
	id := c.Param("id")
	if err := config.DB.Preload("Server").First(&system, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Id not found"})
		return
	}

	config.DB.Model(&models.Documentation{}).Where("system_id = ?", system.ID).Count(&system.DocsCount)
	config.DB.Model(&models.Note{}).Where("system_id = ?", system.ID).Count(&system.NotesCount)
	config.DB.Model(&models.FeatureRequest{}).Where("system_id = ?", system.ID).Count(&system.FeaturesCount)

	c.JSON(http.StatusOK, system)
}

// CreateSystem godoc
// @Summary      Create a new system
// @Description  Create a new system database entry by providing system fields
// @Tags         systems
// @Accept       json
// @Produce      json
// @Param        request body   models.CreateSystemRequest  true  "System creation payload"
// @Success      201  {object}  models.System
// @Failure      400  {object}  map[string]string "error: Invalid request body"
// @Failure      404  {object}  map[string]string "error: Server not found"
// @Failure      500  {object}  map[string]string "error: Failed to create system"
// @Router       /api/systems [post]
func CreateSystem(c *gin.Context) {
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

	system := models.System{
		Name:        request.Name,
		Type:        request.Type,
		Links:       request.Links,
		ExtraLinks:  request.ExtraLinks,
		ServerId:    serverID,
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

	config.DB.Preload("Server").First(&system, system.ID)
	c.JSON(http.StatusCreated, gin.H{
		"message": "System created successfully",
		"system":  system,
	})
}

// UpdateSystem godoc
// @Summary      Update a system
// @Description  Update details of an existing system by ID
// @Tags         systems
// @Accept       json
// @Produce      json
// @Param        id   path      int  true  "System ID"
// @Param        request body   models.UpdateSystemRequest  true  "Fields to update"
// @Success      200  {object}  models.System
// @Failure      400  {object}  map[string]string "error: Bad request"
// @Failure      404  {object}  map[string]string "error: Id not found"
// @Failure      500  {object}  map[string]string "error: Failed to update database"
// @Router       /api/systems/{id} [put]
func UpdateSystem(c *gin.Context) {
	var system models.System
	id := c.Param("id")

	if err := config.DB.First(&system, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Id not found"})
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

	config.DB.Preload("Server").First(&system, id)
	c.JSON(http.StatusOK, system)
}

// DeleteSystem godoc
// @Summary      Delete a system
// @Description  Delete a system record and its related notes/features from database
// @Tags         systems
// @Produce      json
// @Param        id   path      int  true  "System ID"
// @Success      200  {object}  map[string]string "message: Delete successfully"
// @Failure      404  {object}  map[string]string "error: Id not found"
// @Failure      500  {object}  map[string]string "error: Failed to delete data"
// @Router       /api/systems/{id} [delete]
func DeleteSystem(c *gin.Context) {
	var system models.System
	id := c.Param("id")

	if err := config.DB.First(&system, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Id not found"})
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
