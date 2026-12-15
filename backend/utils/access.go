package utils

import (
	"backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func IsAdmin(role string) bool {
	return role == "Administrator"
}

func IsIntern(role string) bool {
	return role == "Intern"
}

// GetAuthContext extracts userID, username, and role from Gin context set by AuthMiddleware
func GetAuthContext(c *gin.Context) (uint, string, string) {
	var userID uint
	if val, ok := c.Get("userID"); ok {
		if id, valid := val.(uint); valid {
			userID = id
		}
	}
	return userID, c.GetString("username"), c.GetString("role")
}

// CanViewSystem checks whether a user is allowed to read a system and its linked docs/notes/features.
// Administrator, Developer, and Viewer can view all systems.
// Intern can ONLY view systems they created (created_by_id == userID) OR example/template systems (is_example == true).
func CanViewSystem(sys models.System, userID uint, role string) bool {
	if !IsIntern(role) {
		return true
	}
	if sys.IsExample {
		return true
	}
	return sys.CreatedByID != nil && *sys.CreatedByID == userID
}

// CanModifySystem checks whether a user is allowed to edit/delete a system or mutate its docs/notes/features.
// Viewer cannot modify anything.
// Administrator and Developer can modify any system.
// Intern can ONLY modify systems they created AND that are NOT example templates.
func CanModifySystem(sys models.System, userID uint, role string) bool {
	if role == "Viewer" {
		return false
	}
	if !IsIntern(role) {
		return role == "Administrator" || role == "Developer"
	}
	if sys.IsExample {
		return false
	}
	return sys.CreatedByID != nil && *sys.CreatedByID == userID
}

// ApplySystemReadScope restricts a GORM query on `systems` for Intern users
func ApplySystemReadScope(query *gorm.DB, userID uint, role string) *gorm.DB {
	if IsIntern(role) {
		return query.Where("created_by_id = ? OR is_example = ?", userID, true)
	}
	return query
}

// VisibleSystemIDs returns all system IDs an Intern user is allowed to see
func VisibleSystemIDs(db *gorm.DB, userID uint) []uint {
	var ids []uint
	db.Model(&models.System{}).
		Where("created_by_id = ? OR is_example = ?", userID, true).
		Pluck("id", &ids)
	return ids
}
