const express = require('express');
const path = require('path');
const { MercadoPagoConfig, Payment } = require('mercadopago');

const app = express();
const PORT = process.env.PORT || 80;

const MP_PUBLIC_KEY = process.env.MP_PUBLIC_KEY || '';
const MP_ACCESS_TOKEN = process.env.MP_ACCESS_TOKEN || '';
const MODO_GRATUITO = String(process.env.MODO_GRATUITO || 'true').toLowerCase() === 'true';

let mpClient = null;
if (MP_ACCESS_TOKEN) {
  mpClient = new MercadoPagoConfig({ accessToken: MP_ACCESS_TOKEN });
}

app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/config', (req, res) => {
  res.json({
    publicKey: MP_PUBLIC_KEY,
    valor: MODO_GRATUITO ? 0 : 2.90,
    modoGratuito: MODO_GRATUITO
  });
});

app.post('/api/criar-pagamento', async (req, res) => {
  try {
    if (MODO_GRATUITO) {
      return res.json({
        id: 'teste-gratuito-' + Date.now(),
        status: 'approved',
        qr_code: null,
        qr_code_base64: null
      });
    }

    if (!mpClient) {
      return res.status(500).json({ erro: 'Mercado Pago não configurado no servidor.' });
    }

    const { formData, email } = req.body || {};
    const payment = new Payment(mpClient);

    const body = {
      transaction_amount: 2.90,
      description: 'EtiquetaPro - Lote de Etiquetas de Envio (Jaraguá Hub)',
      payment_method_id: formData.payment_method_id,
      payer: {
        email: email || formData?.payer?.email || 'cliente@jaraguahub.com.br',
        identification: formData?.payer?.identification
      }
    };

    if (formData.token) body.token = formData.token;
    if (formData.installments) body.installments = Number(formData.installments);
    if (formData.issuer_id) body.issuer_id = formData.issuer_id;

    const result = await payment.create({ body });

    res.json({
      id: result.id,
      status: result.status,
      qr_code: result.point_of_interaction?.transaction_data?.qr_code || null,
      qr_code_base64: result.point_of_interaction?.transaction_data?.qr_code_base64 || null
    });
  } catch (error) {
    console.error('Erro Mercado Pago:', error);
    res.status(400).json({ erro: 'Não foi possível processar o pagamento.' });
  }
});

app.get('/api/status-pagamento/:id', async (req, res) => {
  try {
    if (MODO_GRATUITO || String(req.params.id).startsWith('teste-gratuito')) {
      return res.json({ status: 'approved' });
    }
    if (!mpClient) {
      return res.status(500).json({ erro: 'Mercado Pago não configurado.' });
    }

    const payment = new Payment(mpClient);
    const result = await payment.get({ id: req.params.id });
    res.json({ status: result.status });
  } catch (error) {
    res.status(400).json({ status: 'pending' });
  }
});

app.get('/ads.txt', (req, res) => {
  res.type('text/plain');
  res.send('google.com, pub-8825698523285344, DIRECT, f08c47fec0942fa0');
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send('User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://etiquetas.jaraguahub.com.br/sitemap.xml');
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml');
  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://etiquetas.jaraguahub.com.br/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`EtiquetaPro rodando na porta ${PORT} | Modo Gratuito: ${MODO_GRATUITO}`);
});
