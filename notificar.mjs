import admin from 'firebase-admin';

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_KEY)) });
const db = admin.firestore();

// Data de daqui a 2 dias, no horário de Brasília (AAAA-MM-DD)
const alvo = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + 2 * 864e5));

const partes = (await db.collection('designacoes').where('data', '==', alvo).get()).docs.map(d => d.data());
const tokens = (await db.collection('tokens').get()).docs.map(d => d.id);
console.log(`${alvo}: ${partes.length} parte(s), ${tokens.length} aparelho(s)`);

for (const p of partes) {
  const categoria = [p.mec && 'Mecânica', p.tri !== false && 'Tribuna'].filter(Boolean).join(' e ');
  for (let i = 0; i < tokens.length; i += 500) {
    const lote = tokens.slice(i, i + 500);
    const res = await admin.messaging().sendEachForMulticast({
      tokens: lote,
      webpush: {
        notification: { title: 'Agenda JW', body: `${categoria} - ${p.texto}`, icon: 'https://gustavok2510.github.io/Agenda-JW/icon.png' },
        fcmOptions: { link: 'https://gustavok2510.github.io/Agenda-JW/' }
      }
    });
    console.log(`Enviadas: ${res.successCount}, falhas: ${res.failureCount}`);
    await Promise.all(res.responses.map((r, j) =>
      r.error?.code === 'messaging/registration-token-not-registered' ? db.collection('tokens').doc(lote[j]).delete() : null));
  }
}
