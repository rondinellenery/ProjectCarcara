// Pacote público autocontido. Nunca inclua o gerenciador, o INI ou dados do coletor.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { crc32, deflateRawSync } from "node:zlib";
import assert from "node:assert/strict";
const bytes = (s) => Buffer.from(s.replace(/\r\n/g, "\n"));
const digest = (b) => createHash("sha256").update(b).digest("hex");
const files = ["42/mod.info", "42/media/lua/server/CarcaraLeitura.lua"];
const parts = files.map((path) => bytes(readFileSync("opcional/CarcaraLeitura/" + path, "utf8")));
assert.match(parts[0].toString(), /^id=CarcaraLeitura$/m);
assert.match(parts[1].toString(), /if not isServer\(\) then return end/);
const version = digest(Buffer.concat(parts)).slice(0, 12);
const names = files.map((s) => s.replaceAll("/", "\\"));
const setup = [
  "@echo off",
  "setlocal DisableDelayedExpansion",
  "title Carcara - Setup do jogador",
  "echo CARCARA DO SERTAO   /   WINDOWS   /   " + version,
  "echo Feche o Project Zomboid. Este setup instala somente CarcaraLeitura no seu usuario.",
  "echo A versao anterior fica em LocalAppData\\Carcara-Jogador\\Backups.",
  'choice /C SN /N /M "Instalar ou conferir agora? [S/N] "',
  'if not "%errorlevel%"=="1" exit /b 0',
  "if not defined USERPROFILE goto erro",
  "if not defined LOCALAPPDATA goto erro",
  'pushd "%~dp0" || goto erro',
  'set "base=%USERPROFILE%\\Zomboid\\mods"',
  'set "dest=%base%\\CarcaraLeitura"',
  'set "id=%RANDOM%-%RANDOM%-%RANDOM%"',
  'set "tempmod=%USERPROFILE%\\Zomboid\\Carcara-Instalacao-%id%"',
  'set "old=%LOCALAPPDATA%\\Carcara-Jogador\\Backups\\' + version + '-%id%"',
  'set "saved="',
  '"%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -NoProfile -NonInteractive -Command "' +
    "$ErrorActionPreference='Stop'; if(Get-Process -Name 'ProjectZomboid*' -ErrorAction SilentlyContinue){Write-Host 'Feche o jogo primeiro.';exit 1}; " +
    names
      .map(
        (n, i) =>
          "if((Get-FileHash -LiteralPath 'CarcaraLeitura\\" +
          n +
          "' -Algorithm SHA256).Hash -ne '" +
          digest(parts[i]) +
          "'){Write-Host 'Pacote incompleto ou alterado. Extraia novamente.';exit 1}; ",
      )
      .join("") +
    'exit 0"',
  "if errorlevel 1 goto erro",
  'if not exist "%dest%\\common\\" goto instalar',
  ...names.map(
    (n) => 'fc /b "CarcaraLeitura\\' + n + '" "%dest%\\' + n + '" >nul || goto instalar',
  ),
  "echo Versao conferida. Voce ja possui os arquivos deste pacote.",
  "goto fim",
  ":instalar",
  'if not exist "%base%\\" mkdir "%base%" || goto erro',
  'if exist "%tempmod%" goto erro',
  'if exist "%old%" goto erro',
  'mkdir "%tempmod%\\common" || goto erro',
  'mkdir "%tempmod%\\42\\media\\lua\\server" || goto erro',
  ...names.flatMap((n) => [
    'copy /b "CarcaraLeitura\\' + n + '" "%tempmod%\\' + n + '" >nul || goto erro',
    'fc /b "CarcaraLeitura\\' + n + '" "%tempmod%\\' + n + '" >nul || goto erro',
  ]),
  'if not exist "%dest%" goto ativar',
  'if not exist "%dest%\\42\\mod.info" goto desconhecido',
  'findstr /x /c:"id=CarcaraLeitura" "%dest%\\42\\mod.info" >nul || goto desconhecido',
  'if not exist "%LOCALAPPDATA%\\Carcara-Jogador\\Backups\\" mkdir "%LOCALAPPDATA%\\Carcara-Jogador\\Backups" || goto erro',
  'move "%dest%" "%old%" >nul || goto erro',
  'set "saved=1"',
  'echo Backup em "%old%"',
  ":ativar",
  'move "%tempmod%" "%dest%" >nul || goto restaurar',
  "echo Instalacao concluida. Abra o jogo e conecte ao Carcara.",
  "goto fim",
  ":restaurar",
  'if defined saved if not exist "%dest%" move "%old%" "%dest%"',
  "goto erro",
  ":desconhecido",
  "echo Pasta anterior desconhecida. Nada foi substituido.",
  ":erro",
  "echo Instalacao interrompida. Confira se extraiu todos os arquivos e fechou o jogo.",
  "echo Se houver backup, confira o caminho informado acima.",
  "pause",
  "exit /b 1",
  ":fim",
  "popd",
  "pause",
  "exit /b 0",
  "",
].join("\r\n");
assert.ok(setup.split("\r\n").every((s) => s.length < 8000));
const archive = [
  ["INSTALAR.cmd", Buffer.from(setup)],
  ...files.map((n, i) => ["CarcaraLeitura/" + n, parts[i]]),
  [
    "LEIA-ME.txt",
    Buffer.from(
      "CarcaraLeitura / Windows / " +
        version +
        "\r\nFeche o jogo. Extraia tudo e abra INSTALAR.cmd. Nao precisa executar como administrador.\r\nUse a copia mais recente do tutorial do portal, etapa 4. A instalacao vale apenas para o jogador.\r\nSe o jogo conectar normalmente, nao precisa instalar. Nenhum dado de conta ou senha e solicitado.\r\n",
    ),
  ],
];
// ZIP clássico, nomes ASCII e data fixa para que o pacote seja reproduzível.
const u16 = (n) => {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
};
const u32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const local = [],
  dir = [];
let offset = 0;
for (const [path, data] of archive) {
  const name = Buffer.from(path),
    zip = deflateRawSync(data);
  const head = Buffer.concat([
    u16(20),
    u16(0),
    u16(8),
    u16(0),
    u16(33),
    u32(crc32(data)),
    u32(zip.length),
    u32(data.length),
    u16(name.length),
    u16(0),
  ]);
  const block = Buffer.concat([u32(0x04034b50), head, name, zip]);
  local.push(block);
  dir.push(Buffer.concat([u32(0x02014b50), u16(20), head, Buffer.alloc(10), u32(offset), name]));
  offset += block.length;
}
const index = Buffer.concat(dir);
const pack = Buffer.concat([
  ...local,
  index,
  u32(0x06054b50),
  u32(0),
  u16(dir.length),
  u16(dir.length),
  u32(index.length),
  u32(offset),
  u16(0),
]);
writeFileSync("public/Carcara-Setup-Jogador.zip", pack);
writeFileSync(
  "public/carcara-setup.json",
  JSON.stringify({ version, hash: digest(pack), lua: digest(parts[1]), info: digest(parts[0]) }),
);
writeFileSync("public/gameplay.webp",Buffer.from(readFileSync("tools/gameplay.webp.b64","ascii"),"base64"));
