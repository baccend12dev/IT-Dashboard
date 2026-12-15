package controllers

import (
	"backend/config"
	"backend/models"
	"backend/utils"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type userSystemCountRow struct {
	CreatedByID uint
	Count       int64
}

// GetUsers returns all users with optional role/status/search filters (Administrator only)
func GetUsers(c *gin.Context) {
	var users []models.User
	query := config.DB.Order("created_at DESC")

	if role := strings.TrimSpace(c.Query("role")); role != "" {
		query = query.Where("role = ?", role)
	}
	if status := strings.TrimSpace(c.Query("status")); status == "active" {
		query = query.Where("is_active = ?", true)
	} else if status == "inactive" {
		query = query.Where("is_active = ?", false)
	}
	if search := strings.TrimSpace(c.Query("search")); search != "" {
		pattern := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(username) LIKE ? OR LOWER(full_name) LIKE ? OR LOWER(department) LIKE ?", pattern, pattern, pattern)
	}

	if err := query.Find(&users).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar pengguna"})
		return
	}

	// Populate how many systems each user created
	var counts []userSystemCountRow
	config.DB.Model(&models.System{}).
		Where("created_by_id IS NOT NULL").
		Select("created_by_id, count(*) as count").
		Group("created_by_id").
		Scan(&counts)
	countMap := make(map[uint]int64, len(counts))
	for _, row := range counts {
		countMap[row.CreatedByID] = row.Count
	}
	for i := range users {
		users[i].SystemsCount = countMap[users[i].ID]
	}

	c.JSON(http.StatusOK, users)
}

// CreateUser creates a new user account (Administrator only)
func CreateUser(c *gin.Context) {
	var req models.CreateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body", "details": err.Error()})
		return
	}

	username := strings.TrimSpace(req.Username)
	if username == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Username tidak boleh kosong"})
		return
	}
	if !models.IsValidRole(req.Role) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Role tidak valid. Role yang diperbolehkan: 'Administrator', 'Developer', 'Intern', 'Viewer'"})
		return
	}

	var existing int64
	config.DB.Model(&models.User{}).Where("LOWER(username) = ?", strings.ToLower(username)).Count(&existing)
	if existing > 0 {
		c.JSON(http.StatusConflict, gin.H{"error": "Username sudah terdaftar"})
		return
	}

	hashedPassword, err := utils.HashPassword(req.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses kata sandi"})
		return
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	user := models.User{
		Username:   username,
		FullName:   strings.TrimSpace(req.FullName),
		Department: strings.TrimSpace(req.Department),
		Password:   hashedPassword,
		Role:       req.Role,
		IsActive:   isActive,
	}

	if err := config.DB.Create(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat pengguna baru"})
		return
	}

	c.JSON(http.StatusCreated, user)
}

// UpdateUser updates user profile, role, or active status (Administrator only)
func UpdateUser(c *gin.Context) {
	id := c.Param("id")
	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pengguna tidak ditemukan"})
		return
	}

	var req models.UpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body", "details": err.Error()})
		return
	}

	currentUserID, _, _ := utils.GetAuthContext(c)

	// Guard against admin locking themselves out
	if user.ID == currentUserID {
		if req.IsActive != nil && !*req.IsActive {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Anda tidak dapat menonaktifkan akun sendiri"})
			return
		}
		if req.Role != nil && *req.Role != "Administrator" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Anda tidak dapat menurunkan role Administrator milik sendiri"})
			return
		}
	}

	updates := make(map[string]interface{})
	if req.FullName != nil {
		updates["full_name"] = strings.TrimSpace(*req.FullName)
	}
	if req.Department != nil {
		updates["department"] = strings.TrimSpace(*req.Department)
	}
	if req.Role != nil {
		if !models.IsValidRole(*req.Role) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Role tidak valid"})
			return
		}
		updates["role"] = *req.Role
	}
	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
	}

	if len(updates) > 0 {
		if err := config.DB.Model(&user).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui data pengguna"})
			return
		}
	}

	config.DB.First(&user, id)
	c.JSON(http.StatusOK, user)
}

// ResetUserPassword resets another user's password (Administrator only)
func ResetUserPassword(c *gin.Context) {
	id := c.Param("id")
	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pengguna tidak ditemukan"})
		return
	}

	var req models.ResetPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Password baru minimal 6 karakter", "details": err.Error()})
		return
	}

	hashed, err := utils.HashPassword(req.NewPassword)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses kata sandi"})
		return
	}

	if err := config.DB.Model(&user).Update("password", hashed).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan password baru"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Password berhasil direset"})
}

// DeleteUser deletes a user account (Administrator only; systems created by the user stay intact with created_by_id nulled)
func DeleteUser(c *gin.Context) {
	id := c.Param("id")
	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pengguna tidak ditemukan"})
		return
	}

	currentUserID, _, _ := utils.GetAuthContext(c)
	if user.ID == currentUserID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Anda tidak dapat menghapus akun sendiri"})
		return
	}

	// Preserve knowledge base entries created by this user by detaching FK
	config.DB.Model(&models.System{}).Where("created_by_id = ?", user.ID).Update("created_by_id", nil)
	config.DB.Model(&models.Documentation{}).Where("created_by_id = ?", user.ID).Update("created_by_id", nil)
	config.DB.Model(&models.Note{}).Where("created_by_id = ?", user.ID).Update("created_by_id", nil)
	config.DB.Model(&models.FeatureRequest{}).Where("created_by_id = ?", user.ID).Update("created_by_id", nil)

	if err := config.DB.Delete(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus pengguna"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Pengguna berhasil dihapus", "id": id})
}

// ChangeOwnPassword allows any authenticated user to change their own password
func ChangeOwnPassword(c *gin.Context) {
	userID, _, _ := utils.GetAuthContext(c)
	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User tidak ditemukan"})
		return
	}

	var req models.ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Password baru minimal 6 karakter", "details": err.Error()})
		return
	}

	if !utils.CheckPasswordHash(req.CurrentPassword, user.Password) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Password saat ini salah"})
		return
	}

	hashed, err := utils.HashPassword(req.NewPassword)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses kata sandi"})
		return
	}

	if err := config.DB.Model(&user).Update("password", hashed).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengubah password"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Password berhasil diubah"})
}
