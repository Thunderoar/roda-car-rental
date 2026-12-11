-- Demonstration inventory for UniSZA Besut Campus. Rates and odometer readings are illustrative.
-- See the fleet photo credits for representative images and attributions.
SET @pickup = 'UniSZA Besut Campus';
INSERT INTO vehicles (id, name, category, price, seats, transmission, fuel, location, description, image, year, colour, mileage) VALUES
('axia', 'Perodua Axia', 'Kompak', 125, 5, 'Auto', 'Petrol', @pickup, 'Hatchback 1.0 L untuk perjalanan harian.', 'fleet-photos/axia.webp', 2024, 'Putih', 28470),
('myvi', 'Perodua Myvi', 'Kompak', 160, 5, 'Auto', 'Petrol', @pickup, 'Hatchback lima pintu dengan tempat duduk belakang boleh lipat.', 'fleet-photos/myvi.webp', 2022, 'Merah', 53680),
('yaris', 'Toyota Yaris', 'Kompak', 185, 5, 'Auto', 'Petrol', @pickup, 'Hatchback 1.5 L untuk perjalanan bandar.', 'fleet-photos/yaris.webp', 2021, 'Putih', 61940),
('bezza', 'Perodua Bezza', 'Sedan', 140, 5, 'Auto', 'Petrol', @pickup, 'Sedan kompak dengan ruang bagasi 508 liter.', 'fleet-photos/bezza.webp', 2021, 'Perang', 72860),
('saga', 'Proton Saga', 'Sedan', 145, 5, 'Auto', 'Petrol', @pickup, 'Sedan kompak dengan transmisi automatik.', 'fleet-photos/saga.webp', 2022, 'Kelabu', 58730),
('city', 'Honda City', 'Sedan', 210, 5, 'Auto', 'Petrol', @pickup, 'Sedan 1.5 L untuk perjalanan harian dan antara bandar.', 'fleet-photos/city.webp', 2021, 'Kelabu gelap', 66420),
('vios', 'Toyota Vios', 'Sedan', 220, 5, 'Auto', 'Petrol', @pickup, 'Sedan petrol 1.5 L dengan transmisi CVT.', 'fleet-photos/vios.webp', 2023, 'Hitam', 43260),
('corolla', 'Toyota Corolla Altis', 'Sedan', 260, 5, 'Auto', 'Petrol', @pickup, 'Sedan 1.8 L dengan transmisi CVT.', 'fleet-photos/corolla.webp', 2019, 'Putih', 92470),
('ativa', 'Perodua Ativa', 'SUV', 200, 5, 'Auto', 'Petrol', @pickup, 'SUV kompak dengan enjin turbo 1.0 L.', 'fleet-photos/ativa.webp', 2021, 'Putih', 68110),
('x50', 'Proton X50', 'SUV', 265, 5, 'Auto', 'Petrol', @pickup, 'SUV kompak dengan enjin turbo 1.5 L.', 'fleet-photos/x50.webp', 2021, 'Biru', 64250),
('x70', 'Proton X70', 'SUV', 315, 5, 'Auto', 'Petrol', @pickup, 'SUV lima tempat duduk dengan enjin turbo.', 'fleet-photos/x70.webp', 2020, 'Biru kelabu', 78930),
('hrv', 'Honda HR-V', 'SUV', 350, 5, 'Auto', 'Petrol', @pickup, 'SUV kompak dengan tempat duduk belakang fleksibel.', 'fleet-photos/hrv.webp', 2022, 'Perak', 57160),
('corolla-cross', 'Toyota Corolla Cross', 'SUV', 375, 5, 'Auto', 'Petrol', @pickup, 'SUV lima tempat duduk dengan enjin petrol 1.8 L.', 'fleet-photos/corolla-cross.webp', 2022, 'Hitam', 55840),
('alza', 'Perodua Alza', 'MPV', 250, 7, 'Auto', 'Petrol', @pickup, 'MPV tiga baris dengan tempat duduk belakang boleh lipat.', 'fleet-photos/alza.webp', 2022, 'Merah', 61520),
('innova', 'Toyota Innova Zenix', 'MPV', 420, 8, 'Auto', 'Petrol', @pickup, 'MPV petrol 2.0 L dengan tiga baris tempat duduk.', 'fleet-photos/innova.webp', 2023, 'Hitam', 46290),
('vellfire', 'Toyota Vellfire', 'Premium', 650, 7, 'Auto', 'Petrol', @pickup, 'MPV tujuh tempat duduk dengan pintu sisi gelangsar.', 'fleet-photos/vellfire.webp', 2018, 'Putih', 105380);

INSERT INTO vehicle_locations (car_id, address)
SELECT id, 'Universiti Sultan Zainal Abidin, Besut Campus, 22200 Besut, Terengganu, Malaysia'
FROM vehicles WHERE location = 'UniSZA Besut Campus';
