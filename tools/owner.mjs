import { db, put } from "./accounts.mjs";
import { createInterface } from "node:readline/promises";
const rl = createInterface({ input: process.stdin, output: process.stdout });
const email = (await rl.question("Seu e-mail Google ja cadastrado no portal: ")).trim();
const users = db.prepare("SELECT id FROM users WHERE email=? COLLATE NOCASE").all(email);
if (users.length !== 1) console.log("Entre pelo Google primeiro. A conta precisa ser unica.");
else if (
  (await rl.question("Transferir a funcao de proprietario para " + email + "? Digite SIM: ")) ===
  "SIM"
) {
  put("system", "owner", { id: users[0].id });
  console.log("Atualize o portal.");
}
rl.close();
