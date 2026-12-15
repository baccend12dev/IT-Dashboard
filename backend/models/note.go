package models

import (
	"time"
)

type Note struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	SystemId    *uint     `json:"system_id"`
	System      *System   `gorm:"foreignKey:SystemId" json:"system,omitempty"`
	CreatedByID *uint     `gorm:"index" json:"created_by_id"`
	Title       string    `gorm:"type:varchar(255)" json:"title"`
	Label       string    `gorm:"type:varchar(50);default:'General'" json:"label"`
	Tags        string    `gorm:"type:varchar(500)" json:"tags"`
	Content     string    `gorm:"type:text" json:"content"`
	Author      string    `gorm:"type:varchar(100)" json:"author"`
	IsPinned    bool      `gorm:"default:false" json:"is_pinned"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// CreateNoteRequest represents the request body when creating a new note (system-scoped or standalone).
type CreateNoteRequest struct {
	SystemId *uint  `json:"system_id"`
	Title    string `json:"title" binding:"required"`
	Label    string `json:"label"`
	Tags     string `json:"tags"`
	Content  string `json:"content" binding:"required"`
	IsPinned bool   `json:"is_pinned"`
}

// UpdateNoteRequest represents the request body when updating a note.
type UpdateNoteRequest struct {
	SystemId    *uint   `json:"system_id"`
	ClearSystem bool    `json:"clear_system"`
	Title       *string `json:"title"`
	Label       *string `json:"label"`
	Tags        *string `json:"tags"`
	Content     *string `json:"content"`
	IsPinned    *bool   `json:"is_pinned"`
}
