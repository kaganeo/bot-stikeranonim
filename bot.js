const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage } = require('@whiskeysockets/baileys');
const readline = require('readline');
const fs = require('fs');
const { exec } = require('child_process');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const question = (t) => new Promise(r => rl.question(t, r));
async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('session');
  const sock = makeWASocket({ auth: state, printQRInTerminal: false });
  sock.ev.on('creds.update', saveCreds);
  if (!sock.authState.creds.registered) {
    const nomor = await question('Masukin nomor nokos lu: ');
    const code = await sock.requestPairingCode(nomor.trim());
    console.log('KODE PAIRING LU: ' + code);
  }
  sock.ev.on('connection.update', (u) => {
    if (u.connection === 'open') console.log('BOT UDAH NYAMBUNG, CO!');
    if (u.connection === 'close') start();
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const from = msg.key.remoteJid;
    const type = Object.keys(msg.message)[0];
    if (type === 'imageMessage' || type === 'videoMessage') {
      try {
        await sock.sendMessage(from, { text: 'Bentar, gw bikinin stikernya...' });
        const buffer = await downloadMediaMessage(msg, 'buffer', {}, { reuploadRequest: sock.updateMediaMessage });
        fs.writeFileSync('temp_input', buffer);
        exec('ffmpeg -y -i temp_input -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2" temp.webp', async (err) => {
          if (err) { await sock.sendMessage(from, { text: 'FFMPEG GAGAL: ' + err.message }); return; }
          const webpBuffer = fs.readFileSync('temp.webp');
          await sock.sendMessage(from, { sticker: webpBuffer });
        });
      } catch (e) { await sock.sendMessage(from, { text: 'GAGAL: ' + e.message }); }
    }
  });
}
start();
