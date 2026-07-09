const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static
app.use(express.static(path.join(__dirname, 'public')));

// Data
const ticketHolders = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'ticketHolders.json'), 'utf-8')
);

const missions = JSON.parse(                                         
  fs.readFileSync(path.join(__dirname, 'data', 'missions.json'), 'utf-8')
);

// Routes
app.get('/', (req, res) => {
  res.render('index', { ticketHolders });
});

app.get('/missions', (req, res) => {
  res.render('missions', { missions });                              
});

// 404
app.use((req, res) => {
  res.status(404).render('missions', { error: 'Destination not found.' });
});

app.listen(PORT, () => {
  console.log(`✦  World End Chariot departing from http://localhost:${PORT}`);
});