package routes

import (
	"backend/controllers"
	"backend/middleware"

	"github.com/gin-gonic/gin"
)

func SetupAuthRoutes(router *gin.Engine) {
	// public auth endpoints
	authGroup := router.Group("/api/auth")
	{
		authGroup.POST("/login", controllers.Login)
	}

	// admin-only register endpoint
	adminAuthGroup := router.Group("/api/auth")
	adminAuthGroup.Use(middleware.AuthMiddleware(), middleware.RoleMiddleware("Administrator"))
	{
		adminAuthGroup.POST("/register", controllers.Register)
	}

	// secured auth endpoints
	securedAuthGroup := router.Group("/api/auth")
	securedAuthGroup.Use(middleware.AuthMiddleware())
	{
		securedAuthGroup.GET("/me", controllers.Me)
		securedAuthGroup.POST("/logout", controllers.Logout)
		securedAuthGroup.PUT("/change-password", controllers.ChangeOwnPassword)
	}
}
