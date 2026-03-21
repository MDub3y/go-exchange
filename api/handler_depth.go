package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// GET /api/v1/depth?symbol=TATA_INR
func (a *App) handleDepth(c *gin.Context) {
	symbol := c.Query("symbol")
	if symbol == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "symbol query param is required"})
		return
	}

	payload, err := a.redis.SendAndAwait(c.Request.Context(), MessageToEngine{
		Type: TypeGetDepth,
		Data: gin.H{"market": symbol},
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Data(http.StatusOK, "application/json", payload)
}
