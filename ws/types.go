package ws

// Incoming WebSocket message methods.
const (
	MethodSubscribe   = "SUBSCRIBE"
	MethodUnsubscribe = "UNSUBSCRIBE"
)

// IncomingMessage is received from WebSocket clients.
// method: "SUBSCRIBE" | "UNSUBSCRIBE"
// params: list of channel names, e.g. ["depth@TATA_INR", "trade@TATA_INR"]
type IncomingMessage struct {
	Method string   `json:"method"`
	Params []string `json:"params"`
}
