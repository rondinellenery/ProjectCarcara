import { describe, expect, it } from "vitest";
import { maintenanceNotice, occupancyLevel, scheduleState } from "@/lib/schedule";

const TZ = "America/Fortaleza"; // UTC-3

describe("barra de ocupação", () => {
  it("fica verde até 60%", () => {
    expect(occupancyLevel(18, 30)).toBe("green");
  });
  it("fica amarela entre 60% e 90%", () => {
    expect(occupancyLevel(19, 30)).toBe("yellow");
    expect(occupancyLevel(27, 30)).toBe("yellow");
  });
  it("fica vermelha acima de 90%", () => {
    expect(occupancyLevel(28, 30)).toBe("red");
  });
  it("mostra servidor lotado com 30 jogadores", () => {
    expect(occupancyLevel(30, 30)).toBe("full");
  });
});

describe("horário do servidor (07h00 às 00h00, Fortaleza)", () => {
  it("está aberto às 10h e conta até a meia-noite", () => {
    const s = scheduleState(new Date("2026-12-24T13:00:00Z"), "07:00:00", "00:00:00", TZ);
    expect(s.open).toBe(true);
    expect(s.msUntilChange).toBe(14 * 3600 * 1000);
  });
  it("está encerrado às 03h e conta até as 07h", () => {
    const s = scheduleState(new Date("2026-12-24T06:00:00Z"), "07:00:00", "00:00:00", TZ);
    expect(s.open).toBe(false);
    expect(s.msUntilChange).toBe(4 * 3600 * 1000);
  });
  it("abre exatamente às 07h e encerra exatamente à meia-noite", () => {
    expect(scheduleState(new Date("2026-12-24T10:00:00Z"), "07:00:00", "00:00:00", TZ).open).toBe(true);
    expect(scheduleState(new Date("2026-12-24T03:00:00Z"), "07:00:00", "00:00:00", TZ).open).toBe(false);
  });
});

describe("avisos de manutenção", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const inMinutes = (m: number) => new Date(now.getTime() + m * 60000);
  it("avisa aos 60, 30, 15, 5 e 1 minuto", () => {
    expect(maintenanceNotice(now, inMinutes(45))).toBe(60);
    expect(maintenanceNotice(now, inMinutes(30))).toBe(30);
    expect(maintenanceNotice(now, inMinutes(10))).toBe(15);
    expect(maintenanceNotice(now, inMinutes(4))).toBe(5);
    expect(maintenanceNotice(now, inMinutes(0.5))).toBe(1);
  });
  it("não avisa com mais de 60 minutos nem depois do início", () => {
    expect(maintenanceNotice(now, inMinutes(61))).toBeNull();
    expect(maintenanceNotice(now, inMinutes(-1))).toBeNull();
  });
});
