package models

import "time"

type User struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	Username     string    `gorm:"type:varchar(100);uniqueIndex;not null" json:"username"`
	FullName     string    `gorm:"type:varchar(150)" json:"full_name"`
	Department   string    `gorm:"type:varchar(100)" json:"department"`
	Password     string    `gorm:"type:varchar(255);not null" json:"-"`                         // excluded from JSON
	Role         string    `gorm:"type:varchar(50);default:'Viewer';not null" json:"role"`      // Administrator, Developer, Intern, Viewer
	IsActive     bool      `gorm:"default:true;not null" json:"is_active"`
	SystemsCount int64     `gorm:"-" json:"systems_count,omitempty"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type RegisterRequest struct {
	Username   string `json:"username" binding:"required"`
	FullName   string `json:"full_name"`
	Department string `json:"department"`
	Password   string `json:"password" binding:"required,min=6"`
	Role       string `json:"role" binding:"required"`
	IsActive   *bool  `json:"is_active"`
}

type CreateUserRequest struct {
	Username   string `json:"username" binding:"required"`
	FullName   string `json:"full_name"`
	Department string `json:"department"`
	Password   string `json:"password" binding:"required,min=6"`
	Role       string `json:"role" binding:"required"`
	IsActive   *bool  `json:"is_active"`
}

type UpdateUserRequest struct {
	FullName   *string `json:"full_name"`
	Department *string `json:"department"`
	Role       *string `json:"role"`
	IsActive   *bool   `json:"is_active"`
}

type ResetPasswordRequest struct {
	NewPassword string `json:"new_password" binding:"required,min=6"`
}

type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password" binding:"required"`
	NewPassword     string `json:"new_password" binding:"required,min=6"`
}

type LoginRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type LoginResponse struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

// IsValidRole checks if the role input is acceptable
func IsValidRole(role string) bool {
	switch role {
	case "Administrator", "Developer", "Intern", "Viewer":
		return true
	}
	return false
}
