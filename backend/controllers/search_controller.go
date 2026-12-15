package controllers

import (
	"backend/config"
	"backend/models"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type DashboardStatsResponse struct {
	TotalSystems        int64                  `json:"total_systems"`
	ActiveSystems       int64                  `json:"active_systems"`
	MaintenanceSystems  int64                  `json:"maintenance_systems"`
	OfflineSystems      int64                  `json:"offline_systems"`
	TotalServers        int64                  `json:"total_servers"`
	TotalDocumentations int64                  `json:"total_documentations"`
	TotalNotes          int64                  `json:"total_notes"`
	PendingRequests     int64                  `json:"pending_requests"`
	RecentDocs          []models.Documentation `json:"recent_docs"`
	RecentNotes         []models.Note          `json:"recent_notes"`
}

// GetDashboardStats returns aggregated summary statistics across the portal
func GetDashboardStats(c *gin.Context) {
	var stats DashboardStatsResponse

	config.DB.Model(&models.System{}).Count(&stats.TotalSystems)
	config.DB.Model(&models.System{}).Where("status IN ?", []string{"Active", "Online"}).Count(&stats.ActiveSystems)
	config.DB.Model(&models.System{}).Where("status = ?", "Maintenance").Count(&stats.MaintenanceSystems)
	config.DB.Model(&models.System{}).Where("status IN ?", []string{"Offline", "Deprecated"}).Count(&stats.OfflineSystems)
	config.DB.Model(&models.Server{}).Count(&stats.TotalServers)
	config.DB.Model(&models.Documentation{}).Count(&stats.TotalDocumentations)
	config.DB.Model(&models.Note{}).Count(&stats.TotalNotes)
	config.DB.Model(&models.FeatureRequest{}).Where("status = ?", "Pending").Count(&stats.PendingRequests)

	config.DB.Preload("System").Order("updated_at DESC").Limit(5).Find(&stats.RecentDocs)
	config.DB.Preload("System").Order("updated_at DESC").Limit(5).Find(&stats.RecentNotes)

	c.JSON(http.StatusOK, stats)
}

type GlobalSearchResponse struct {
	Systems        []models.System        `json:"systems"`
	Documentations []models.Documentation `json:"documentations"`
	Notes          []models.Note          `json:"notes"`
	Servers        []models.Server        `json:"servers"`
}

// GlobalSearch searches across systems, documentations, notes, and servers
func GlobalSearch(c *gin.Context) {
	q := strings.TrimSpace(c.Query("q"))
	res := GlobalSearchResponse{
		Systems:        []models.System{},
		Documentations: []models.Documentation{},
		Notes:          []models.Note{},
		Servers:        []models.Server{},
	}

	if q == "" {
		c.JSON(http.StatusOK, res)
		return
	}

	pattern := "%" + strings.ToLower(q) + "%"

	config.DB.Preload("Server").
		Where("LOWER(name) LIKE ? OR LOWER(type) LIKE ? OR LOWER(description) LIKE ? OR LOWER(links) LIKE ? OR LOWER(category) LIKE ? OR LOWER(owner) LIKE ?",
			pattern, pattern, pattern, pattern, pattern, pattern).
		Limit(10).
		Find(&res.Systems)

	config.DB.Preload("System").
		Where("LOWER(title) LIKE ? OR LOWER(category) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(content) LIKE ?",
			pattern, pattern, pattern, pattern).
		Limit(10).
		Find(&res.Documentations)

	config.DB.Preload("System").
		Where("LOWER(title) LIKE ? OR LOWER(label) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(content) LIKE ?",
			pattern, pattern, pattern, pattern).
		Limit(10).
		Find(&res.Notes)

	config.DB.
		Where("LOWER(name) LIKE ? OR LOWER(ip) LIKE ? OR LOWER(os) LIKE ? OR LOWER(location) LIKE ?",
			pattern, pattern, pattern, pattern).
		Limit(10).
		Find(&res.Servers)

	c.JSON(http.StatusOK, res)
}
