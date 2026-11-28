CREATE TABLE IF NOT EXISTS `push_devices` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NULL,
  `token` varchar(255) NOT NULL,
  `platform` enum('ios','android','web') NOT NULL DEFAULT 'ios',
  `device_id` varchar(255) NULL,
  `is_active` boolean NOT NULL DEFAULT true,
  `last_seen_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `push_devices_token_unique` (`token`),
  KEY `pd_user_id_idx` (`user_id`),
  KEY `pd_active_idx` (`is_active`),
  KEY `pd_platform_idx` (`platform`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
