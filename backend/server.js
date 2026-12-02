require("dotenv").config();
const express = require("express");
const cors = require("cors"); // Importamos la conexion creada en db.js
const conexion = require("./db");
const Resena = require("./mongo"); // Modelo MongoDB creado en mongo.js
const { subirImagenCloudinary } = require("./cloudinary"); // Servicio de imagenes de Cloudinary

const app = express();

// Middlewares globales
app.use(cors());

// Limite de 10 MB para el envio de imagenes en Base64 hacia Cloudinary
app.use(express.json({ limit: "15mb" }));

// Verificar que la tabla productos tenga la columna imagen_url
function verificarColumnaImagen() {
    return new Promise((resolve, reject) => {

        conexion.query(
            "SHOW COLUMNS FROM productos LIKE 'imagen_url'",
            (err, resultados) => {

                if (err) {
                    console.error("Error al verificar la columna imagen_url:", err);
                    return reject(err);
                }

                // Si la columna no existe, la creamos
                if (resultados.length === 0) {

                    conexion.query(
                        "ALTER TABLE productos ADD COLUMN imagen_url VARCHAR(500) DEFAULT NULL",
                        (errAlter) => {

                            if (errAlter) {
                                console.error("Error al crear la columna imagen_url:", errAlter);
                                return reject(errAlter);
                            }

                            console.log("Columna imagen_url agregada correctamente a productos");
                            resolve();
                        }
                    );

                } else {
                    console.log("La columna imagen_url ya existe en productos");
                    resolve();
                }
            }
        );
    });
}

// GET: Obtener todos los productos
app.get("/productos", (req, res) => {
    const sql = "SELECT * FROM productos";

    conexion.query(sql, (error, resultados) => {
        if (error) {
            console.error("Error al consultar productos:", error);
            return res.status(500).json({
                mensaje: "Error al consultar los productos"
            });
        }

        res.json(resultados);
    });
});

// POST: Registrar un producto
app.post("/productos", async (req, res) => {
    try {
        const { nombre, precio, stock, imagenBase64, imagen_url } = req.body;
        let urlImgenFinal = imagen_url || null;

        // Si se selecciona una imagen, la subimos a Cloudinary
        if (imagenBase64) {
            urlImgenFinal = await subirImagenCloudinary(imagenBase64);
        }

        if (!nombre || precio === undefined || stock === undefined) {
            return res.status(400).json({
                mensaje: "Debes completar todos los campos"
            });
        }

        const sql = `
            INSERT INTO productos (nombre, precio, stock, imagen_url)
            VALUES (?, ?, ?, ?)
        `;

        const valores = [nombre, precio, stock, urlImgenFinal];

        conexion.query(sql, valores, (error, resultado) => {
            if (error) {
                console.error("Error al registrar producto:", error);
                return res.status(500).json({
                    mensaje: "Error al registrar el producto"
                });
            }

            res.status(201).json({
                mensaje: "Producto registrado correctamente",
                id: resultado.insertId
            });
        });

    } catch (error) {
        console.error("Error al subir imagen o crear producto:", error.message);

        res.status(500).json({
            mensaje: error.message || "Error al subir la imagen a Cloudinary"
        });
    }
});

// PUT: Actualizar un producto por su ID
app.put("/productos/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { nombre, precio, stock, imagenBase64, imagen_url } = req.body;
        let urlImgenFinal = imagen_url || null;

        // Si se selecciona una nueva imagen, se sube a Cloudinary
        if (imagenBase64) {
            urlImgenFinal = await subirImagenCloudinary(imagenBase64);
        }

        if (!nombre || precio === undefined || stock === undefined) {
            return res.status(400).json({
                mensaje: "Debes completar todos los campos"
            });
        }

        const sql = `
            UPDATE productos
            SET nombre = ?, precio = ?, stock = ?,
                imagen_url = COALESCE(?, imagen_url)
            WHERE id = ?
        `;

        const valores = [nombre, precio, stock, urlImgenFinal, id];

        conexion.query(sql, valores, (error, resultado) => {
            if (error) {
                console.error("Error al actualizar:", error);
                return res.status(500).json({
                    mensaje: "Error al actualizar el producto"
                });
            }

            if (resultado.affectedRows === 0) {
                return res.status(404).json({
                    mensaje: "No se encontró el producto con ese ID"
                });
            }

            res.json({
                mensaje: "Producto actualizado correctamente",
                imagen_url: urlImgenFinal
            });
        });

    } catch (error) {
        console.error("Error al actualizar producto o imagen:", error.message);

        res.status(500).json({
            mensaje: error.message || "Error al actualizar la imagen en Cloudinary"
        });
    }
});

// DELETE: Eliminar un producto por su ID
app.delete("/productos/:id", (req, res) => {
    const id = req.params.id;

    const sql = "DELETE FROM productos WHERE id = ?";

    conexion.query(sql, [id], (error, resultado) => {
        if (error) {
            console.error("Error al eliminar:", error);
            return res.status(500).json({
                mensaje: "Error al eliminar el producto"
            });
        }

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el producto con ese ID"
            });
        }

        res.json({
            mensaje: "Producto eliminado correctamente"
        });
    });
});

// ====== Rutas Contacto ========

// GET: Obtener todos los mensajes
app.get("/mensajes_contacto", (req, res) => {
    const sql = "SELECT id, nombre_completo, correo, asunto, mensaje, fecha_envio FROM contactos ORDER BY fecha_envio DESC";

    conexion.query(sql, (error, resultados) => {
        if (error) {
            console.error("Error al consultar mensajes:", error);
            return res.status(500).json({
                mensaje: "Error al consultar los mensajes"
            });
        }

        res.json(resultados);
    });
});

// POST: Registrar un mensaje
app.post("/mensajes_contacto", (req, res) => {
    const { nombre_completo, correo, asunto, mensaje } = req.body;

    if (![nombre_completo, correo, asunto, mensaje].every(
        (valor) => typeof valor === "string" && valor.trim()
    )) {
        return res.status(400).json({
            mensaje: "Debes completar todos los campos"
        });
    }

    const sql = `
        INSERT INTO contactos (nombre_completo, correo, asunto, mensaje, fecha_envio)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    `;

    const valores = [
        nombre_completo.trim(),
        correo.trim(),
        asunto.trim(),
        mensaje.trim()
    ];

    conexion.query(sql, valores, (error, resultado) => {
        if (error) {
            console.error("Error al registrar el mensaje:", error);
            return res.status(500).json({
                mensaje: "Error al registrar el mensaje"
            });
        }

        res.status(201).json({
            mensaje: "Mensaje registrado correctamente",
            id: resultado.insertId
        });
    });
});

// PUT: Actualizar un mensaje por su ID
app.put("/mensajes_contacto/:id", (req, res) => {
    const { nombre_completo, correo, asunto, mensaje } = req.body;

    if (![nombre_completo, correo, asunto, mensaje].every(
        (valor) => typeof valor === "string" && valor.trim()
    )) {
        return res.status(400).json({
            mensaje: "Debes completar todos los campos"
        });
    }

    const sql = `
        UPDATE contactos
        SET nombre_completo = ?, correo = ?, asunto = ?, mensaje = ?
        WHERE id = ?
    `;

    const valores = [
        nombre_completo.trim(),
        correo.trim(),
        asunto.trim(),
        mensaje.trim(),
        req.params.id
    ];

    conexion.query(sql, valores, (error, resultado) => {
        if (error) {
            console.error("Error al actualizar el mensaje:", error);
            return res.status(500).json({
                mensaje: "Error al actualizar el mensaje"
            });
        }

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el mensaje con ese ID"
            });
        }

        res.json({
            mensaje: "Mensaje actualizado correctamente"
        });
    });
});

// DELETE: Eliminar un mensaje por su ID
app.delete("/mensajes_contacto/:id", (req, res) => {
    const id = req.params.id;

    const sql = "DELETE FROM contactos WHERE id = ?";

    conexion.query(sql, [id], (error, resultado) => {
        if (error) {
            console.error("Error al eliminar:", error);
            return res.status(500).json({
                mensaje: "Error al eliminar el mensaje"
            });
        }

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el mensaje con ese ID"
            });
        }

        res.json({
            mensaje: "Mensaje eliminado correctamente"
        });
    });
});

//-----------------------------------------------------
//Rutas de RESEÑAS DE PRODUCTOS (MONGODB - NOSQL)
//-----------------------------------------------------


//8.  Obtener todas las reseñas (READ)
app.get("/resenas", async (req, res) => {
    try {
        const resenas = await Resena.find().sort({fecha: -1});
        res.json(resenas);
    } catch (error) {
        console.error("Error al consultar las reseñas", error);
        res.status(500).json({mensaje: "Error al consultar las reseñas"});
    }
});



//9 Crear una nueva reseña (CREATE)
app.post("/resenas", async (req, res) => {
    try {
        const { producto, cliente, calificacion, comentario, etiquetas, detalles} = req.body;

        if (!producto || !cliente || !calificacion || !comentario) {
            return res
            .status(400)
            .json({mensaje: "Producto, cliente, calificacion, y comentario son obligatorios"});
        }
        const nuevaResena = new Resena({
            producto, 
            cliente,
            calificacion: Number(calificacion),
            comentario,
            etiquetas: {
                pros: detalles?.pros || "",
                contras: detalles?.contras || "",
            },
        });
        const resenaGuardada = await nuevaResena.save();

        res.status(201).json({
            mensaje: "Reseñas resgistrada correctamente",
            id: resenaGuardada_id,
            documento: resenaGuardada,
        });
    } catch (error) {
        console.error("Error al crear reseña", error);
        res.status(500).json({mensaje: "Error al guardar la reseña"});
    }
});


// 10 Actualizar una reseña existente por su id(UPDATE)

app.put("/resenas/:id", async ( req, res)=> {
    try {
        const id = req.params.id;
        const {producto, cliente, calificacion, comentario, etiquetas, detalles} = req.body;

        const resenaActualizada = await Resena.findByIdAndUpdate(
            id,
            {
                producto,
                cliente,
                calificacion: Number(calificacion),
                comentario,
                etiquetas: Array.isArray(etiquetas) ? etiquetas: [],
                detalles: {
                    pros: detalles?.pros || "",
                    contras: detalles?.contras || "",
                },
            },
            {new: true, runValidators: true}
        );
        if (!resenaActualizada) {
            return res.status(404).json({mensaje: "Reseña no encontrada"});
        }

        res.json({
            mensaje: "Reseña actualizada correctamente",
            documento: resenaActualizada,
        });
    } catch (error) {
        console.error("Error al actualizar reseña:", error);
        res.status(500).json({mensaje: "Error al actualizar la reseña"});
    }
});


// 11 Eliminar una reseña por su ID

app.delete("/resenas/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const reseñasEliminada = await Resena.findByIdAndDelete(id);

        if (!resenaEliminada) {
            return res.status(404).json({mensaje: "Reseña no encontrada"});
        }
        res.json({mensaje: "Reseña eliminada correctamente"});
    } catch (error) {
        console.error("Error al eliminar reseña:", error)
        res.status(500).json({mensaje: "Error al eliminar la reseña"});
    }
});


// Iniciar servidor después de verificar la columna
const PORT = process.env.PORT || 3000;

async function iniciarServidor() {
    try {
        await verificarColumnaImagen();

        app.listen(PORT, () => {
            console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error("No se pudo iniciar el servidor:", error.message);
    }
}

iniciarServidor();
