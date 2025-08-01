
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const Strategy = require('passport-discord').Strategy;
const fetch = require('node-fetch');
const path = require('path');

const app = express();

const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const REDIRECT_URI = process.env.REDIRECT_URI;
const API_URL = process.env.API_URL;
const SESSION_SECRET = process.env.SESSION_SECRET || 'secret';

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));

passport.use(new Strategy({
  clientID: CLIENT_ID,
  clientSecret: CLIENT_SECRET,
  callbackURL: REDIRECT_URI,
  scope: ['identify', 'guilds']
}, (accessToken, refreshToken, profile, done) => {
  process.nextTick(() => done(null, profile));
}));

app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
}));

app.use(passport.initialize());
app.use(passport.session());

function checkAuth(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect('/login');
}

// Rotas de autenticação
app.get('/login', passport.authenticate('discord'));
app.get('/callback',
  passport.authenticate('discord', { failureRedirect: '/' }),
  (req, res) => res.redirect('/dashboard')
);
app.get('/logout', (req, res) => {
  req.logout(() => {
    res.redirect('/');
  });
});

// Rota pública
app.get('/', (req, res) => {
  res.render('index', { user: req.user });
});

// Dashboard protegido
app.get('/dashboard', checkAuth, (req, res) => {
  res.render('dashboard', { user: req.user, result: null, xpData: null, embedResult: null });
});

// Buscar XP via API
app.post('/dashboard/xp', checkAuth, async (req, res) => {
  const userId = req.body.userId;
  try {
    const response = await fetch(\`\${API_URL}/xp/\${userId}\`);
    const xpData = await response.json();
    res.render('dashboard', { user: req.user, result: null, xpData, embedResult: null });
  } catch (err) {
    res.render('dashboard', { user: req.user, result: 'Erro ao buscar XP', xpData: null, embedResult: null });
  }
});

// Alterar prefixo via API
app.post('/dashboard/prefix', checkAuth, async (req, res) => {
  const { guildId, prefix } = req.body;
  try {
    const response = await fetch(\`\${API_URL}/set-prefix\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId, prefix })
    });
    const result = await response.json();
    res.render('dashboard', { user: req.user, result, xpData: null, embedResult: null });
  } catch (err) {
    res.render('dashboard', { user: req.user, result: { success: false, message: 'Erro ao alterar prefixo' }, xpData: null, embedResult: null });
  }
});

// Editar embed via API
app.post('/dashboard/embed', checkAuth, async (req, res) => {
  const { guildId, title, description, color } = req.body;
  try {
    const response = await fetch(\`\${API_URL}/edit-embed\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId, title, description, color })
    });
    const embedResult = await response.json();
    res.render('dashboard', { user: req.user, result: null, xpData: null, embedResult });
  } catch (err) {
    res.render('dashboard', { user: req.user, result: null, xpData: null, embedResult: { success: false, message: 'Erro ao editar embed' } });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(\`Servidor rodando na porta \${PORT}\`));
