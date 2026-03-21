package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// GET /api/v1/trades?market=TATA_INR
// TODO: fetch recent trades from the database.
func (a *App) handleTrades(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{})
}
