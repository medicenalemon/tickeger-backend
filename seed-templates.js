const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Template = require('./models/Template');

dotenv.config();

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    const templates = [
      {
        title: 'Saludo Inicial',
        text: 'Hola, \n\nGracias por contactarte con nosotros. Estamos revisando tu solicitud y te daremos una respuesta a la brevedad.\n\nSaludos,'
      },
      {
        title: 'Solicitud de Más Información',
        text: 'Para poder ayudarte mejor, ¿podrías proporcionarnos más detalles o capturas de pantalla del problema que estás experimentando?'
      },
      {
        title: 'Resolución de Ticket',
        text: 'Hola,\n\nTe informamos que hemos resuelto el problema reportado. Por favor, verifica y si todo está correcto, procederemos a cerrar el ticket.\n\nGracias,'
      }
    ];

    for (let t of templates) {
      const exists = await Template.findOne({ title: t.title });
      if (!exists) {
        await Template.create(t);
      }
    }
    console.log("Templates seeded");
    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
