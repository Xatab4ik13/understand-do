import { setResponseHeader } from "@tanstack/react-start/server";
import { DEFAULT_COMPANY, type CompanyContent, type CompanySnapshot } from "../companyContent";
import { requireAdmin, requireSameOrigin } from "./admin.server";
import { readState, updateState } from "./adminStore.server";

export async function companyContent(): Promise<CompanySnapshot> {
  setResponseHeader("Cache-Control", "no-store");
  const state = await readState();
  return { content: state.company ?? DEFAULT_COMPANY, revision: state.companyRevision };
}

export async function saveCompany(
  content: CompanyContent,
  revision: number,
): Promise<CompanySnapshot> {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state);
    if (state.companyRevision !== revision)
      throw new Error("Другой администратор уже изменил данные компании. Обновите страницу.");
    state.company = content;
    state.companyRevision++;
    return { content, revision: state.companyRevision };
  });
}
