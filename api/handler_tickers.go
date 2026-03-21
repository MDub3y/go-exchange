package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// GET /api/v1/tickers
// TODO: fetch live ticker data from the engine or a cache.
func (a *App) handleTickers(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{})
}
