package models

import (
	"time"
)

type System struct {
	ID              uint             `gorm:"primaryKey" json:"id"`
	Name            string           `gorm:"type:varchar(255)" json:"name"`
	Type            string           `gorm:"type:varchar(255)" json:"type"`
	Links           string           `gorm:"type:varchar(500)" json:"links"`
	ExtraLinks      string           `gorm:"type:text" json:"extra_links"`
	ServerId        *uint            `json:"server_id"`
	Server          *Server          `gorm:"foreignKey:ServerId" json:"server,omitempty"`
	CreatedByID     *uint            `gorm:"index" json:"created_by_id"`
	CreatedBy       *User            `gorm:"foreignKey:CreatedByID" json:"created_by,omitempty"`
	IsExample       bool             `gorm:"default:false;index" json:"is_example"`
	Status          string           `gorm:"type:varchar(255)" json:"status"`
	Category        string           `gorm:"type:varchar(100)" json:"category"`
	Environment     string           `gorm:"type:varchar(50);default:'Production'" json:"environment"`
	Owner           string           `gorm:"type:varchar(150)" json:"owner"`
	IsPinned        bool             `gorm:"default:false" json:"is_pinned"`
	Description     string           `gorm:"type:text" json:"description"`
	Notes           []Note           `gorm:"foreignKey:SystemId;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"notes,omitempty"`
	FeatureRequests []FeatureRequest `gorm:"foreignKey:SystemId;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"feature_requests,omitempty"`
	Documentations  []Documentation  `gorm:"foreignKey:SystemId;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"documentations,omitempty"`
	DocsCount       int64            `gorm:"-" json:"docs_count"`
	NotesCount      int64            `gorm:"-" json:"notes_count"`
	FeaturesCount   int64            `gorm:"-" json:"features_count"`
	CreatedAt       time.Time        `json:"created_at"`
	UpdatedAt       time.Time        `json:"updated_at"`
}

// CreateSystemRequest represents the expected structure of the request body when creating a new system.
type CreateSystemRequest struct {
	Name        string `json:"name" binding:"required"`
	Type        string `json:"type" binding:"required"`
	Links       string `json:"links" binding:"required"`
	ExtraLinks  string `json:"extra_links"`
	ServerId    *uint  `json:"server_id"`
	IsExample   *bool  `json:"is_example"`
	Status      string `json:"status" binding:"required"`
	Category    string `json:"category"`
	Environment string `json:"environment"`
	Owner       string `json:"owner"`
	IsPinned    bool   `json:"is_pinned"`
	Description string `json:"description"`
}

// UpdateSystemRequest represents the expected structure when updating a system.
type UpdateSystemRequest struct {
	Name        *string `json:"name"`
	Type        *string `json:"type"`
	Links       *string `json:"links"`
	ExtraLinks  *string `json:"extra_links"`
	ServerId    *uint   `json:"server_id"`
	ClearServer bool    `json:"clear_server"`
	IsExample   *bool   `json:"is_example"`
	Status      *string `json:"status"`
	Category    *string `json:"category"`
	Environment *string `json:"environment"`
	Owner       *string `json:"owner"`
	IsPinned    *bool   `json:"is_pinned"`
	Description *string `json:"description"`
}

