package controllers

import (
	"backend/config"
	"backend/models"
	"backend/utils"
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

// GetDashboardStats returns aggregated summary statistics scoped by the current user's role
func GetDashboardStats(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)
	var stats DashboardStatsResponse

	// Servers are visible (read-only) for all roles including Intern
	config.DB.Model(&models.Server{}).Count(&stats.TotalServers)

	if utils.IsIntern(role) {
		visibleIDs := utils.VisibleSystemIDs(config.DB, userID)

		utils.ApplySystemReadScope(config.DB.Model(&models.System{}), userID, role).Count(&stats.TotalSystems)
		utils.ApplySystemReadScope(config.DB.Model(&models.System{}), userID, role).Where("status IN ?", []string{"Active", "Online"}).Count(&stats.ActiveSystems)
		utils.ApplySystemReadScope(config.DB.Model(&models.System{}), userID, role).Where("status = ?", "Maintenance").Count(&stats.MaintenanceSystems)
		utils.ApplySystemReadScope(config.DB.Model(&models.System{}), userID, role).Where("status IN ?", []string{"Offline", "Deprecated"}).Count(&stats.OfflineSystems)

		if len(visibleIDs) > 0 {
			config.DB.Model(&models.Documentation{}).Where("system_id IN ?", visibleIDs).Count(&stats.TotalDocumentations)
			config.DB.Model(&models.Note{}).Where("(system_id IN ?) OR (system_id IS NULL AND created_by_id = ?)", visibleIDs, userID).Count(&stats.TotalNotes)
			config.DB.Model(&models.FeatureRequest{}).Where("status = ? AND system_id IN ?", "Pending", visibleIDs).Count(&stats.PendingRequests)

			config.DB.Preload("System").Where("system_id IN ?", visibleIDs).Order("updated_at DESC").Limit(5).Find(&stats.RecentDocs)
			config.DB.Preload("System").Where("(system_id IN ?) OR (system_id IS NULL AND created_by_id = ?)", visibleIDs, userID).Order("updated_at DESC").Limit(5).Find(&stats.RecentNotes)
		} else {
			config.DB.Model(&models.Note{}).Where("system_id IS NULL AND created_by_id = ?", userID).Count(&stats.TotalNotes)
			config.DB.Preload("System").Where("system_id IS NULL AND created_by_id = ?", userID).Order("updated_at DESC").Limit(5).Find(&stats.RecentNotes)
		}
	} else {
		config.DB.Model(&models.System{}).Count(&stats.TotalSystems)
		config.DB.Model(&models.System{}).Where("status IN ?", []string{"Active", "Online"}).Count(&stats.ActiveSystems)
		config.DB.Model(&models.System{}).Where("status = ?", "Maintenance").Count(&stats.MaintenanceSystems)
		config.DB.Model(&models.System{}).Where("status IN ?", []string{"Offline", "Deprecated"}).Count(&stats.OfflineSystems)
		config.DB.Model(&models.Documentation{}).Count(&stats.TotalDocumentations)
		config.DB.Model(&models.Note{}).Count(&stats.TotalNotes)
		config.DB.Model(&models.FeatureRequest{}).Where("status = ?", "Pending").Count(&stats.PendingRequests)

		config.DB.Preload("System").Order("updated_at DESC").Limit(5).Find(&stats.RecentDocs)
		config.DB.Preload("System").Order("updated_at DESC").Limit(5).Find(&stats.RecentNotes)
	}

	c.JSON(http.StatusOK, stats)
}

type GlobalSearchResponse struct {
	Systems        []models.System        `json:"systems"`
	Documentations []models.Documentation `json:"documentations"`
	Notes          []models.Note          `json:"notes"`
	Servers        []models.Server        `json:"servers"`
}

// GlobalSearch searches across systems, documentations, notes, and servers with role scoping
func GlobalSearch(c *gin.Context) {
	userID, _, role := utils.GetAuthContext(c)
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

	// Systems (scoped for Intern)
	sysQuery := config.DB.Preload("Server")
	sysQuery = utils.ApplySystemReadScope(sysQuery, userID, role)
	sysQuery.
		Where("LOWER(name) LIKE ? OR LOWER(type) LIKE ? OR LOWER(description) LIKE ? OR LOWER(links) LIKE ? OR LOWER(category) LIKE ? OR LOWER(owner) LIKE ?",
			pattern, pattern, pattern, pattern, pattern, pattern).
		Limit(10).
		Find(&res.Systems)

	// Documentations & Notes (scoped for Intern)
	if utils.IsIntern(role) {
		visibleIDs := utils.VisibleSystemIDs(config.DB, userID)
		if len(visibleIDs) > 0 {
			config.DB.Preload("System").
				Where("system_id IN ?", visibleIDs).
				Where("LOWER(title) LIKE ? OR LOWER(category) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(content) LIKE ?",
					pattern, pattern, pattern, pattern).
				Limit(10).
				Find(&res.Documentations)

			config.DB.Preload("System").
				Where("(system_id IN ?) OR (system_id IS NULL AND created_by_id = ?)", visibleIDs, userID).
				Where("LOWER(title) LIKE ? OR LOWER(label) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(content) LIKE ?",
					pattern, pattern, pattern, pattern).
				Limit(10).
				Find(&res.Notes)
		} else {
			config.DB.Preload("System").
				Where("system_id IS NULL AND created_by_id = ?", userID).
				Where("LOWER(title) LIKE ? OR LOWER(label) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(content) LIKE ?",
					pattern, pattern, pattern, pattern).
				Limit(10).
				Find(&res.Notes)
		}
	} else {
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
	}

	// Servers (read-only visible to all authenticated users including Intern)
	config.DB.
		Where("LOWER(name) LIKE ? OR LOWER(ip) LIKE ? OR LOWER(os) LIKE ? OR LOWER(location) LIKE ?",
			pattern, pattern, pattern, pattern).
		Limit(10).
		Find(&res.Servers)

	c.JSON(http.StatusOK, res)
}
