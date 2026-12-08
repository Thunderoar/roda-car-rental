-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 04, 2026 at 02:19 PM
-- Server version: 10.11.19-MariaDB
-- PHP Version: 8.5.13

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `roda_rental`
--

-- --------------------------------------------------------

--
-- Table structure for table `accounts`
--

CREATE TABLE `accounts` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(120) NOT NULL,
  `email` varchar(190) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `avatar` longtext DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `accounts`
--

INSERT INTO `accounts` (`id`, `name`, `email`, `password_hash`, `avatar`, `created_at`) VALUES
(1, 'Ammar Rasydan', 'ammarrn776@gmail.com', '$2y$12$1bfGeEFybNwe.CLWXtxWbuGXpGixohl49sqqEfLwJ3WkVWF8HbjHi', NULL, '2026-11-27 07:27:01'),
(2, 'F1025_Ammar_S1', 'admin@gmail.com', '$2y$12$IYIlKOJ9qovMAiQimVf5Ce.xpBDOlWUqxChjb8dyKW2HwRoh78fNW', NULL, '2026-12-01 12:38:09'),
(4, 'Admin', 'admin@gmail2.com', '$2y$12$mYrJ7TgkjNcEPApea75PKO6LDxaXDmcddpumBj3XUtjZEHpraislm', NULL, '2026-12-01 12:40:41'),
(6, 'F1025_Ammar_S1', 'admin2@gmail.com', '$2y$12$xDOp2bf4ovOq9UkAzbeNJuiG2XyHxPjnG5bxF9Gfe5IWa3ZAKK9jy', NULL, '2026-12-04 13:14:03');

-- --------------------------------------------------------

--
-- Table structure for table `bookings`
--

CREATE TABLE `bookings` (
  `id` char(36) NOT NULL,
  `user_id` int(10) UNSIGNED NOT NULL,
  `reference_code` varchar(30) NOT NULL,
  `car_id` varchar(40) NOT NULL,
  `name` varchar(120) NOT NULL,
  `phone` varchar(30) NOT NULL,
  `email` varchar(190) NOT NULL,
  `location` varchar(80) NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `days` tinyint(3) UNSIGNED NOT NULL,
  `total` decimal(10,2) NOT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'Menunggu pengesahan',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `bookings`
--

INSERT INTO `bookings` (`id`, `user_id`, `reference_code`, `car_id`, `name`, `phone`, `email`, `location`, `start_date`, `end_date`, `days`, `total`, `status`, `created_at`) VALUES
('64a5bb80-b61d-4122-88e1-72212eb4e42d', 1, 'RD-D1E83FDF7153', 'city', 'AMMAR RASYDAN DANIEAL BIN SAIFUL NAZRI', '01137486449', 'ammarrn776@gmail.com', 'KLIA', '2026-12-02', '2026-12-03', 1, 185.00, 'Diluluskan', '2026-12-01 12:52:49'),
('7c34e102-b6b9-48a5-a74c-46e704d58e57', 4, 'RD-B073A602AF2B', 'city', 'gbh', '0987654321', 'ammarrn776@gmail.com', 'KLIA', '2026-12-05', '2026-12-06', 1, 185.00, 'Dibatalkan', '2026-12-04 07:51:42'),
('97f2dff8-6630-4fcc-b1d4-0ee81416c4eb', 1, 'RD-9E20B37A12E5', 'vellfire', 'F1025_Ammar_S1', '01137486449', 'ammarrn776@gmail.com', 'Kuantan', '2026-12-02', '2026-12-03', 1, 520.00, 'Diluluskan', '2026-12-01 13:04:06'),
('aa09011f-e87e-475a-99d7-02e535543c00', 1, 'RD-6128032', 'myvi', 'AMMAR RASYDAN DANIEAL BIN SAIFUL NAZRI', '01137486449', 'ammarrn776@gmail.com', 'Kuala Lumpur', '2026-12-02', '2026-12-03', 1, 120.00, 'Ditolak', '2026-12-01 12:27:12'),
('bf510cca-efc4-4e08-8f26-fc7edbbba6be', 1, 'RD-AB07C602C6C0', 'axia', 'F1025_Ammar_S1', '01137486449', 'ammarrn776@gmail.com', 'Kuala Lumpur', '2026-12-05', '2026-12-06', 1, 95.00, 'Diluluskan', '2026-12-04 08:39:32');

-- --------------------------------------------------------

--
-- Table structure for table `employees`
--

CREATE TABLE `employees` (
  `user_id` int(10) UNSIGNED NOT NULL,
  `active` tinyint(4) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `payments`
--

CREATE TABLE `payments` (
  `id` int(10) UNSIGNED NOT NULL,
  `booking_id` char(36) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `reference` varchar(100) NOT NULL,
  `status` enum('Pending','Approved','Rejected') DEFAULT 'Pending'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `payments`
--

INSERT INTO `payments` (`id`, `booking_id`, `amount`, `reference`, `status`) VALUES
(1, '97f2dff8-6630-4fcc-b1d4-0ee81416c4eb', 104.00, 'CASH-c583fb7d27c876664744', 'Pending'),
(2, '97f2dff8-6630-4fcc-b1d4-0ee81416c4eb', 104.00, 'CASH-42263edb3205bff500c3', 'Pending');

-- --------------------------------------------------------

--
-- Table structure for table `payment_details`
--

CREATE TABLE `payment_details` (
  `payment_id` int(10) UNSIGNED NOT NULL,
  `method` varchar(10) NOT NULL,
  `receipt` mediumtext DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `payment_details`
--

INSERT INTO `payment_details` (`payment_id`, `method`, `receipt`) VALUES
(1, 'Cash', NULL),
(2, 'Cash', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `rental_settings`
--

CREATE TABLE `rental_settings` (
  `setting_key` varchar(40) NOT NULL,
  `setting_value` mediumtext NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `staff`
--

CREATE TABLE `staff` (
  `user_id` int(10) UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `staff`
--

INSERT INTO `staff` (`user_id`) VALUES
(4);

-- --------------------------------------------------------

--
-- Table structure for table `vehicles`
--

CREATE TABLE `vehicles` (
  `id` varchar(40) NOT NULL,
  `name` varchar(120) NOT NULL,
  `category` varchar(30) NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `seats` int(11) NOT NULL,
  `transmission` varchar(20) NOT NULL,
  `fuel` varchar(20) NOT NULL,
  `location` varchar(255) NOT NULL,
  `plate` varchar(30) DEFAULT NULL,
  `year` int(11) DEFAULT NULL,
  `colour` varchar(40) NOT NULL DEFAULT '',
  `mileage` int(11) NOT NULL DEFAULT 0,
  `description` varchar(500) NOT NULL DEFAULT '',
  `image` mediumtext DEFAULT NULL,
  `status` enum('Available','Maintenance','Unavailable') NOT NULL DEFAULT 'Available',
  `archived` tinyint(4) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `vehicles`
--

INSERT INTO `vehicles` (`id`, `name`, `category`, `price`, `seats`, `transmission`, `fuel`, `location`, `plate`, `year`, `colour`, `mileage`, `description`, `image`, `status`, `archived`) VALUES
('axia', 'Perodua Axia', 'Kompak', 95.00, 5, 'Auto', 'Petrol', 'Kuala Lumpur', NULL, NULL, '', 0, '', 'uploads/vehicles/ee712a74bd62ffe7b46e095818533a91.jpg', 'Available', 0),
('city', 'Honda City', 'Sedan', 185.00, 5, 'Auto', 'Petrol', 'KLIA', NULL, NULL, '', 0, '', 'uploads/vehicles/1c152a450bd9cc0cc2ce05f63e263148.jpg', 'Available', 0),
('corolla', 'Toyota Corolla Altis', 'Sedan', 230.00, 5, 'Auto', 'Petrol', 'Johor Bahru', NULL, NULL, '', 0, '', NULL, 'Available', 1),
('myvi', 'Perodua Myvi', 'Kompak', 120.00, 5, 'Auto', 'Petrol', 'Kuala Lumpur', NULL, NULL, '', 0, '', NULL, 'Available', 1),
('vellfire', 'Toyota Vellfire', 'Premium', 520.00, 7, 'Auto', 'Petrol', 'Kuala Lumpur', NULL, NULL, '', 0, '', NULL, 'Available', 0),
('x50', 'Proton X50', 'SUV', 2600.00, 5, 'Auto', 'Petrol', 'Pulau Pinang', NULL, NULL, '', 0, '', NULL, 'Available', 0);

-- --------------------------------------------------------

--
-- Table structure for table `vehicle_activity_logs`
--

CREATE TABLE `vehicle_activity_logs` (
  `id` int(11) NOT NULL,
  `car_id` varchar(40) NOT NULL,
  `actor_id` int(10) UNSIGNED NOT NULL,
  `action` varchar(40) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `vehicle_activity_logs`
--

INSERT INTO `vehicle_activity_logs` (`id`, `car_id`, `actor_id`, `action`, `created_at`) VALUES
(1, 'x50', 4, 'Archived', '2026-12-01 13:25:05'),
(2, 'corolla', 4, 'Archived', '2026-12-01 13:25:17'),
(3, 'x50', 4, 'Restored', '2026-12-01 13:25:22'),
(4, 'myvi', 4, 'Archived', '2026-12-01 13:25:30'),
(5, 'city', 4, 'Updated', '2026-12-01 13:36:35'),
(6, 'x50', 4, 'Updated', '2026-12-01 13:44:57'),
(7, 'x50', 4, 'Archived', '2026-12-04 08:05:51'),
(8, 'x50', 4, 'Restored', '2026-12-04 08:06:18'),
(9, 'axia', 4, 'Updated', '2026-12-04 08:44:17'),
(10, 'x50', 4, 'Archived', '2026-12-04 08:45:03'),
(11, 'x50', 4, 'Restored', '2026-12-04 08:45:29');

-- --------------------------------------------------------

--
-- Table structure for table `vehicle_locations`
--

CREATE TABLE `vehicle_locations` (
  `car_id` varchar(40) NOT NULL,
  `address` varchar(255) NOT NULL,
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `vehicle_locations`
--

INSERT INTO `vehicle_locations` (`car_id`, `address`, `updated_at`) VALUES
('axia', 'Kuala Lumpur', '2026-12-04 08:44:17'),
('city', 'KLIA', '2026-12-01 13:36:35'),
('x50', 'Pulau Pinang', '2026-12-01 13:44:57');

-- --------------------------------------------------------

--
-- Table structure for table `vehicle_maintenance`
--

CREATE TABLE `vehicle_maintenance` (
  `id` int(11) NOT NULL,
  `car_id` varchar(40) NOT NULL,
  `notes` varchar(500) NOT NULL,
  `actor_id` int(10) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `verification`
--

CREATE TABLE `verification` (
  `user_id` int(10) UNSIGNED NOT NULL,
  `licence` varchar(80) NOT NULL,
  `expiry` date NOT NULL,
  `status` enum('Pending','Approved','Rejected') DEFAULT 'Pending'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `verification`
--

INSERT INTO `verification` (`user_id`, `licence`, `expiry`, `status`) VALUES
(1, '123456789', '2026-12-23', 'Approved');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `accounts`
--
ALTER TABLE `accounts`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `bookings`
--
ALTER TABLE `bookings`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference_code` (`reference_code`),
  ADD KEY `idx_bookings_user` (`user_id`),
  ADD KEY `idx_bookings_car_dates` (`car_id`,`start_date`,`end_date`);

--
-- Indexes for table `employees`
--
ALTER TABLE `employees`
  ADD PRIMARY KEY (`user_id`);

--
-- Indexes for table `payments`
--
ALTER TABLE `payments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD KEY `booking_id` (`booking_id`);

--
-- Indexes for table `payment_details`
--
ALTER TABLE `payment_details`
  ADD PRIMARY KEY (`payment_id`);

--
-- Indexes for table `rental_settings`
--
ALTER TABLE `rental_settings`
  ADD PRIMARY KEY (`setting_key`);

--
-- Indexes for table `staff`
--
ALTER TABLE `staff`
  ADD PRIMARY KEY (`user_id`);

--
-- Indexes for table `vehicles`
--
ALTER TABLE `vehicles`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `plate` (`plate`);

--
-- Indexes for table `vehicle_activity_logs`
--
ALTER TABLE `vehicle_activity_logs`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `vehicle_locations`
--
ALTER TABLE `vehicle_locations`
  ADD PRIMARY KEY (`car_id`);

--
-- Indexes for table `vehicle_maintenance`
--
ALTER TABLE `vehicle_maintenance`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `verification`
--
ALTER TABLE `verification`
  ADD PRIMARY KEY (`user_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `accounts`
--
ALTER TABLE `accounts`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `payments`
--
ALTER TABLE `payments`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `vehicle_activity_logs`
--
ALTER TABLE `vehicle_activity_logs`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `vehicle_maintenance`
--
ALTER TABLE `vehicle_maintenance`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `bookings`
--
ALTER TABLE `bookings`
  ADD CONSTRAINT `fk_bookings_account` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `employees`
--
ALTER TABLE `employees`
  ADD CONSTRAINT `employees_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `payments`
--
ALTER TABLE `payments`
  ADD CONSTRAINT `payments_ibfk_1` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `payment_details`
--
ALTER TABLE `payment_details`
  ADD CONSTRAINT `payment_details_ibfk_1` FOREIGN KEY (`payment_id`) REFERENCES `payments` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `staff`
--
ALTER TABLE `staff`
  ADD CONSTRAINT `staff_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `verification`
--
ALTER TABLE `verification`
  ADD CONSTRAINT `verification_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
USE roda_rental;
CREATE TABLE IF NOT EXISTS rental_journey (booking_id CHAR(36) PRIMARY KEY, pickup_time TIME NOT NULL DEFAULT '10:00:00', return_time TIME NOT NULL DEFAULT '10:00:00', handover VARCHAR(12) NOT NULL DEFAULT 'Pickup', delivery_address VARCHAR(255) NOT NULL DEFAULT '', stage VARCHAR(40) NOT NULL DEFAULT '', note VARCHAR(500) NOT NULL DEFAULT '', FOREIGN KEY(booking_id) REFERENCES bookings(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS rental_events (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, booking_id CHAR(36) NOT NULL, stage VARCHAR(40) NOT NULL, staff_name VARCHAR(120) NOT NULL, note VARCHAR(500) NOT NULL DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(booking_id) REFERENCES bookings(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
