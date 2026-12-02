require("dotenv").config();
const mongoose = require("mongoose")

// 1. Configuracion de la conexion a MongoDB (local en Compas)
// En desarrollo local (Mongo Compas) usa 127.0.0.1:27017
// En produccion (Mongo Atlas / Render) toma la variable MONGO_URI del .env

const MONGO_URI = process.env.MONGO_URI || 
"mongodb://127.0.0.1:27017/tienda_nosql";

mongoose
.connect(MONGO_URI)
.then(() => {
    const modo = process.env.MONGO_URI ? "MongoDB Atlas" : "MongoDB Local";
    console.log(`Conexion exitosa con la BD de NoSQL: ${modo}`);
})
.catch((error) => {
    console.error("Error al conectar con MongoDB", error.message);
});

// 2. Definir el Esquema y Modelo NoSQL (Coleccion: "resenas")

const resenaSchema = new mongoose.Schema({
    producto: {
        type: String,
        required: true,
        trim: true,
    },
    cliente: {
        type: String,
        required: true,
        trim: true,
    },
    calificacion: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
    },
    comentario: {
        type: String,
        required: true,
        trim: true,
    },
    etiquetas:  {
        type: [String],
        default: [],
    },
    detalles: {
        pros: {type: String, default: "", trim: true},
        contras: {type: String, default: "", trim: true},
    },
    fecha: {
        type: Date,
        default: Date.now,
    },
});

// Creamos el modelo "Resena" que apuntara a la coleccion "resenas" en MongoDB
const Resena = mongoose.model("Resena", resenaSchema, "resena");

module.exports = Resena