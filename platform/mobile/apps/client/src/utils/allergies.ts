/** F08: alergias e restrições do perfil (`profiles.dietary_restrictions`), digitadas separadas por vírgula. */
export const allergiesToText = (list: string[] | null | undefined) => (list ?? []).join(', ');
export const allergiesFromText = (text: string) => text.split(',').map((x) => x.trim()).filter(Boolean);
