package routes

import (
	"backend/controllers"
	"backend/middleware"

	"github.com/gin-gonic/gin"
)

func SetupNoteRoutes(router *gin.Engine) {
	noteRoutes := router.Group("/api/systems/:id/notes")
	noteRoutes.Use(middleware.AuthMiddleware())
	{
		noteRoutes.GET("", controllers.GetNotesBySystemID)

		writeGroup := noteRoutes.Group("")
		writeGroup.Use(middleware.RoleMiddleware("Administrator", "Developer", "Intern"))
		{
			writeGroup.POST("", controllers.CreateNote)
		}
	}

	// Global & standalone notes routes
	globalNotes := router.Group("/api/notes")
	globalNotes.Use(middleware.AuthMiddleware())
	{
		globalNotes.GET("", controllers.GetAllNotes)

		writeGlobal := globalNotes.Group("")
		writeGlobal.Use(middleware.RoleMiddleware("Administrator", "Developer", "Intern"))
		{
			writeGlobal.POST("", controllers.CreateGlobalNote)
		}
	}

	noteIndividual := router.Group("/api/notes/:id")
	noteIndividual.Use(middleware.AuthMiddleware(), middleware.RoleMiddleware("Administrator", "Developer", "Intern"))
	{
		noteIndividual.PUT("", controllers.UpdateNote)
		noteIndividual.DELETE("", controllers.DeleteNote)
	}
}
