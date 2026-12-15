package routes

import (
	"backend/controllers"
	"backend/middleware"

	"github.com/gin-gonic/gin"
)

func SetupSearchRoutes(router *gin.Engine) {
	secured := router.Group("/api")
	secured.Use(middleware.AuthMiddleware())
	{
		secured.GET("/dashboard/stats", controllers.GetDashboardStats)
		secured.GET("/search", controllers.GlobalSearch)
	}
}
