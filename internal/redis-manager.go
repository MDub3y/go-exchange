package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"sync"

	"github.com/redis/go-redis/v9"
)

type RedisManager struct {
	Client *redis.Client
	ctx    context.Context
}

var (
	instance *RedisManager
	once     sync.Once
)

func GetRedisManager() *RedisManager {
	once.Do(func() {
		client := redis.NewClient(&redis.Options{
			Addr:     "localhost:6379",
			Password: "",
			DB:       0,
		})

		ctx := context.Background()
		if err := client.Ping(ctx).Err(); err != nil {
			log.Fatalf("Could not connect to redis: %v\n", err)
		}

		instance = &RedisManager{
			Client: client,
			ctx:    ctx,
		}
		fmt.Println("Connected to Redis")
	})
	return instance
}

func (r *RedisManager) PushMessage(message DbMessage) {
	data, err := json.Marshal(message)
	if err != nil {
		log.Printf("Error marshalling Db message: %v\n", err)
		return
	}

	err = r.Client.LPush(r.ctx, "db_processor", data).Err()
	if err != nil {
		log.Printf("Error pushing to the db_processor: %v\n", err)
	}
}
