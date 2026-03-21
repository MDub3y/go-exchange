package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// POST /api/v1/order
func (a *App) handleCreateOrder(c *gin.Context) {
	var req CreateOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	payload, err := a.redis.SendAndAwait(c.Request.Context(), MessageToEngine{
		Type: TypeCreateOrder,
		Data: gin.H{
			"market":   req.Market,
			"price":    req.Price,
			"quantity": req.Quantity,
			"side":     req.Side,
			"userId":   req.UserId,
		},
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Data(http.StatusOK, "application/json", payload)
}

// DELETE /api/v1/order
func (a *App) handleCancelOrder(c *gin.Context) {
	var req CancelOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	payload, err := a.redis.SendAndAwait(c.Request.Context(), MessageToEngine{
		Type: TypeCancelOrder,
		Data: gin.H{
			"orderId": req.OrderId,
			"market":  req.Market,
		},
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Data(http.StatusOK, "application/json", payload)
}

// GET /api/v1/order/open?userId=1&market=TATA_INR
func (a *App) handleGetOpenOrders(c *gin.Context) {
	userId := c.Query("userId")
	market := c.Query("market")
	if userId == "" || market == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "userId and market query params are required"})
		return
	}

	payload, err := a.redis.SendAndAwait(c.Request.Context(), MessageToEngine{
		Type: TypeGetOpenOrders,
		Data: gin.H{
			"userId": userId,
			"market": market,
		},
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Data(http.StatusOK, "application/json", payload)
}
