package api

import (
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
)

// App holds shared dependencies and owns the HTTP router.
type App struct {
	router *gin.Engine
	redis  *RedisManager
	db     *DB
}

// NewApp wires up middleware and routes then returns the App.
func NewApp(redis *RedisManager, db *DB) *App {
	mode := os.Getenv("GIN_MODE")
	if mode == "" {
		mode = gin.ReleaseMode
	}
	gin.SetMode(mode)

	r := gin.New()
	r.Use(gin.Recovery())     // recover from panics, return 500
	r.Use(corsMiddleware())    // CORS headers + OPTIONS preflight
	r.Use(requestLogger())    // structured JSON request logging

	app := &App{router: r, redis: redis, db: db}
	app.registerRoutes()
	return app
}

// Handler returns the http.Handler for use with http.Server.
func (a *App) Handler() http.Handler {
	return a.router
}

func (a *App) registerRoutes() {
	v1 := a.router.Group("/api/v1")

	v1.GET("/depth", a.handleDepth)
	v1.GET("/klines", a.handleKlines)
	v1.GET("/tickers", a.handleTickers)
	v1.GET("/trades", a.handleTrades)

	order := v1.Group("/order")
	order.POST("", a.handleCreateOrder)
	order.DELETE("", a.handleCancelOrder)
	order.GET("/open", a.handleGetOpenOrders)
}

// corsMiddleware adds CORS headers and handles OPTIONS preflight requests.
func corsMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, DELETE, PUT, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

// requestLogger emits one structured log line per request.
func requestLogger() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		slog.Info("http",
			"method", c.Request.Method,
			"path", c.Request.URL.Path,
			"status", c.Writer.Status(),
			"latency_ms", time.Since(start).Milliseconds(),
			"ip", c.ClientIP(),
		)
	}
}
