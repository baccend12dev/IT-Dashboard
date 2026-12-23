package models

import (
	"strings"
	"time"
)

type Documentation struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	SystemId    *uint     `json:"system_id"`
	ServerId    *uint     `gorm:"index;check:documentation_owner,(system_id IS NULL) <> (server_id IS NULL)" json:"server_id"`
	Server      *Server   `gorm:"foreignKey:ServerId;constraint:OnDelete:RESTRICT" json:"server,omitempty"`
	System      *System   `gorm:"foreignKey:SystemId" json:"system,omitempty"`
	CreatedByID *uint     `gorm:"index" json:"created_by_id"`
	Title       string    `gorm:"type:varchar(255)" json:"title"`
	Category    string    `gorm:"type:varchar(100)" json:"category"`
	Tags        string    `gorm:"type:varchar(500)" json:"tags"`
	Content     string    `gorm:"type:text" json:"content"`
	Author      string    `gorm:"type:varchar(100)" json:"author"`
	UpdatedBy   string    `gorm:"type:varchar(100)" json:"updated_by"`
	IsPinned    bool      `gorm:"default:false" json:"is_pinned"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type CreateDocumentationRequest struct {
	Title    string `json:"title" binding:"required"`
	Category string `json:"category" binding:"required"`
	Tags     string `json:"tags"`
	Content  string `json:"content" binding:"required"`
	IsPinned bool   `json:"is_pinned"`
}

type UpdateDocumentationRequest struct {
	Title    string  `json:"title"`
	Category string  `json:"category"`
	Tags     *string `json:"tags"`
	Content  string  `json:"content"`
	IsPinned *bool   `json:"is_pinned"`
}

// IsValidDocumentationCategory allows any non-empty custom category up to 100 characters
func IsValidDocumentationCategory(category string) bool {
	trimmed := strings.TrimSpace(category)
	return len(trimmed) > 0 && len(trimmed) <= 100
}
