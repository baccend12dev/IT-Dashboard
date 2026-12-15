package middleware

import (
	"backend/config"
	"backend/models"
	"backend/utils"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// AuthMiddleware authenticates requests using Bearer JWT tokens and verifies the user is still active
func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Header otorisasi diperlukan"})
			c.Abort()
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Format header otorisasi harus Bearer {token}"})
			c.Abort()
			return
		}

		claims, err := utils.ValidateToken(parts[1])
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Token tidak valid atau kedaluwarsa"})
			c.Abort()
			return
		}

		// Verify user still exists and is active in DB (instant revocation on deactivation or role update)
		role := claims.Role
		username := claims.Username
		if config.DB != nil {
			var user models.User
			if err := config.DB.First(&user, claims.UserID).Error; err != nil {
				c.JSON(http.StatusUnauthorized, gin.H{"error": "Akun tidak ditemukan atau telah dihapus"})
				c.Abort()
				return
			}
			if !user.IsActive {
				c.JSON(http.StatusUnauthorized, gin.H{"error": "Akun Anda dinonaktifkan. Hubungi Administrator."})
				c.Abort()
				return
			}
			role = user.Role
			username = user.Username
		}

		// Store user data in context for downstream handlers
		c.Set("userID", claims.UserID)
		c.Set("username", username)
		c.Set("role", role)

		c.Next()
	}
}

// RoleMiddleware checks if the user's role matches any of the allowed roles
func RoleMiddleware(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		roleVal, exists := c.Get("role")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{"error": "Informasi hak akses tidak ditemukan"})
			c.Abort()
			return
		}

		role := roleVal.(string)
		isAllowed := false
		for _, allowedRole := range allowedRoles {
			if role == allowedRole {
				isAllowed = true
				break
			}
		}

		if !isAllowed {
			c.JSON(http.StatusForbidden, gin.H{"error": "Anda tidak memiliki akses untuk aksi ini"})
			c.Abort()
			return
		}

		c.Next()
	}
}
