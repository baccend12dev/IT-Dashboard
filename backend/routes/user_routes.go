package routes

import (
	"backend/controllers"
	"backend/middleware"

	"github.com/gin-gonic/gin"
)

func SetupUserRoutes(router *gin.Engine) {
	userGroup := router.Group("/api/users")
	userGroup.Use(middleware.AuthMiddleware(), middleware.RoleMiddleware("Administrator"))
	{
		userGroup.GET("", controllers.GetUsers)
		userGroup.POST("", controllers.CreateUser)
		userGroup.PUT("/:id", controllers.UpdateUser)
		userGroup.PUT("/:id/password", controllers.ResetUserPassword)
		userGroup.DELETE("/:id", controllers.DeleteUser)
	}
}
