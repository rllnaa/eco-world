// --- KONSTANTA & VARIABEL GLOBAL ---
const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 400;
const CANVAS = document.getElementById('simulation-canvas');

let plants = [];
let rabbits = [];
let wolves = [];
let simulationInterval = null;
let entityIdCounter = 0;

// Konstanta Aturan Hidup
const ENERGY_LOSS_RATE = 0.5; // Energi yang hilang per siklus (200ms)
const RABBIT_REPRO_ENERGY = 80;
const WOLF_REPRO_ENERGY = 90;
const RABBIT_EAT_ENERGY = 30; // Energi didapat dari Tumbuhan
const WOLF_EAT_ENERGY = 50;  // Energi didapat dari Kelinci

// --- FUNGSI UTAMA ENTITAS (OOP Sederhana) ---

class Entity {
    constructor(type, x, y, energy, size) {
        this.id = ++entityIdCounter;
        this.type = type;
        this.x = x;
        this.y = y;
        this.energy = energy;
        this.size = size;

        this.element = document.createElement('div');
        this.element.classList.add('entity', type);
        this.element.style.width = `${size}px`;
        this.element.style.height = `${size}px`;
        this.updatePosition();
        CANVAS.appendChild(this.element);
    }

    updatePosition() {
        // Memastikan objek tetap di dalam batas kanvas
        this.x = Math.max(0, Math.min(CANVAS_WIDTH - this.size, this.x));
        this.y = Math.max(0, Math.min(CANVAS_HEIGHT - this.size, this.y));
        
        this.element.style.left = `${this.x}px`;
        this.element.style.top = `${this.y}px`;
    }

    remove() {
        this.element.remove();
    }
}

class Plant extends Entity {
    constructor(x, y) {
        super('plant', x, y, RABBIT_EAT_ENERGY, 8);
    }
}

class Animal extends Entity {
    constructor(type, x, y, energy, size, speed) {
        super(type, x, y, energy, size);
        this.speed = speed;
    }

    move() {
        // Gerakan acak sederhana
        const dx = (Math.random() - 0.5) * this.speed;
        const dy = (Math.random() - 0.5) * this.speed;
        this.x += dx;
        this.y += dy;
        this.updatePosition();
    }
}

class Rabbit extends Animal {
    constructor(x, y, initialEnergy = 50) {
        super('rabbit', x, y, initialEnergy, 12, 10);
    }
}

class Wolf extends Animal {
    constructor(x, y, initialEnergy = 50) {
        super('wolf', x, y, initialEnergy, 14, 8);
    }

    // Gerak prioritas (mengejar Kelinci terdekat)
    move(target) {
        if (target) {
            // Gerak menuju target
            const angle = Math.atan2(target.y - this.y, target.x - this.x);
            this.x += Math.cos(angle) * this.speed * 0.5; // Lebih lambat dari gerakan acak
            this.y += Math.sin(angle) * this.speed * 0.5;
        } else {
            // Gerak acak
            super.move();
        }
        this.updatePosition();
    }
}

// --- FUNGSI SIMULASI UTAMA ---

function getRandomPosition() {
    return {
        x: Math.random() * (CANVAS_WIDTH - 20) + 10,
        y: Math.random() * (CANVAS_HEIGHT - 20) + 10
    };
}

function spawnEntity(type, count) {
    for (let i = 0; i < count; i++) {
        const pos = getRandomPosition();
        if (type === 'plant') {
            plants.push(new Plant(pos.x, pos.y));
        } else if (type === 'rabbit') {
            rabbits.push(new Rabbit(pos.x, pos.y));
        } else if (type === 'wolf') {
            wolves.push(new Wolf(pos.x, pos.y));
        }
    }
}

function checkCollision(obj1, obj2) {
    const distance = Math.sqrt(
        Math.pow(obj1.x - obj2.x, 2) + Math.pow(obj1.y - obj2.y, 2)
    );
    // Asumsi tabrakan jika jarak kurang dari rata-rata ukuran kedua objek
    return distance < (obj1.size + obj2.size) / 2;
}

function updateMovementAndInteractions() {
    // 1. Pergerakan Serigala dan Interaksi Makan (Serigala vs Kelinci)
    wolves = wolves.filter(wolf => {
        // Cari kelinci terdekat (target)
        let targetRabbit = null;
        let minDistance = Infinity;

        rabbits.forEach(rabbit => {
            const dist = Math.sqrt(Math.pow(wolf.x - rabbit.x, 2) + Math.pow(wolf.y - rabbit.y, 2));
            if (dist < minDistance && dist < 100) { // Hanya kejar dalam radius 100
                minDistance = dist;
                targetRabbit = rabbit;
            }
        });

        wolf.move(targetRabbit);

        // Cek Makan Kelinci
        const eatenRabbitIndex = rabbits.findIndex(rabbit => checkCollision(wolf, rabbit));
        if (eatenRabbitIndex !== -1) {
            rabbits[eatenRabbitIndex].remove();
            rabbits.splice(eatenRabbitIndex, 1);
            wolf.energy += WOLF_EAT_ENERGY;
            wolf.element.style.backgroundColor = '#cc0000'; // Flash
            setTimeout(() => wolf.element.style.backgroundColor = '#4a4a4a', 100);
        }

        // Cek Reproduksi Serigala
        if (wolf.energy >= WOLF_REPRO_ENERGY) {
            wolves.push(new Wolf(wolf.x + 5, wolf.y + 5, wolf.energy / 2));
            wolf.energy /= 2;
        }

        // Cek Kematian
        wolf.energy -= ENERGY_LOSS_RATE;
        if (wolf.energy <= 0) {
            wolf.remove();
            return false; // Hapus dari array
        }
        return true;
    });

    // 2. Pergerakan Kelinci dan Interaksi Makan (Kelinci vs Tumbuhan)
    rabbits = rabbits.filter(rabbit => {
        rabbit.move();

        // Cek Makan Tumbuhan
        const eatenPlantIndex = plants.findIndex(plant => checkCollision(rabbit, plant));
        if (eatenPlantIndex !== -1) {
            plants[eatenPlantIndex].remove();
            plants.splice(eatenPlantIndex, 1);
            rabbit.energy += RABBIT_EAT_ENERGY;
            rabbit.element.style.border = '2px solid #008000'; // Flash
            setTimeout(() => rabbit.element.style.border = '1px solid #ccc', 100);
            
            // Tumbuhan tumbuh kembali
            setTimeout(() => spawnEntity('plant', 1), 5000); 
        }

        // Cek Reproduksi Kelinci
        if (rabbit.energy >= RABBIT_REPRO_ENERGY) {
            rabbits.push(new Rabbit(rabbit.x + 5, rabbit.y + 5, rabbit.energy / 2));
            rabbit.energy /= 2;
        }

        // Cek Kematian
        rabbit.energy -= ENERGY_LOSS_RATE;
        if (rabbit.energy <= 0) {
            rabbit.remove();
            return false; // Hapus dari array
        }
        return true;
    });

    updateStats();
}

function updateStats() {
    document.getElementById('plant-count').textContent = plants.length;
    document.getElementById('rabbit-count').textContent = rabbits.length;
    document.getElementById('wolf-count').textContent = wolves.length;
}

function initialize() {
    resetSimulation();
    
    // Populasi Awal
    spawnEntity('plant', 20); 
    spawnEntity('rabbit', 5);
    spawnEntity('wolf', 2);
    
    updateStats();
    document.getElementById('start-btn').textContent = "Jeda";
}

function resetSimulation() {
    clearInterval(simulationInterval);
    plants.forEach(p => p.remove());
    rabbits.forEach(r => r.remove());
    wolves.forEach(w => w.remove());
    
    plants = [];
    rabbits = [];
    wolves = [];
    entityIdCounter = 0;
    
    updateStats();
    document.getElementById('start-btn').textContent = "Mulai Simulasi";
}

function toggleSimulation() {
    if (simulationInterval) {
        clearInterval(simulationInterval);
        simulationInterval = null;
        document.getElementById('start-btn').textContent = "Lanjutkan";
    } else {
        if (plants.length === 0 && rabbits.length === 0 && wolves.length === 0) {
             initialize(); // Inisialisasi jika belum ada apa-apa
        }
        simulationInterval = setInterval(updateMovementAndInteractions, 200); // Main Loop setiap 200ms
        document.getElementById('start-btn').textContent = "Jeda";
    }
}

// --- Event Listeners ---
document.getElementById('start-btn').addEventListener('click', toggleSimulation);
document.getElementById('reset-btn').addEventListener('click', resetSimulation);

// Inisialisasi tampilan awal
resetSimulation();
