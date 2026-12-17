import dayjs from "dayjs";

/** Cédula ecuatoriana: 10 dígitos, provincia 01-24 o 30, tercer dígito < 6 y verificador módulo 10. */
export function cedulaValida(ci) {
    const c = String(ci || "").replace(/\D/g, "");
    if (!/^\d{10}$/.test(c)) return false;
    const provincia = Number(c.slice(0, 2));
    if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) return false;
    if (Number(c[2]) >= 6) return false;
    let suma = 0;
    for (let i = 0; i < 9; i++) {
        let d = Number(c[i]) * (i % 2 === 0 ? 2 : 1);
        if (d > 9) d -= 9;
        suma += d;
    }
    return (10 - (suma % 10)) % 10 === Number(c[9]);
}

// Regla de antd Form para la cédula (los pasaportes no se validan con el algoritmo)
export const reglaCedula = (getTipo = () => "CI") => ({
    validator(_, value) {
        if (!value) return Promise.resolve();
        if (getTipo() === "PA" || cedulaValida(value)) return Promise.resolve();
        return Promise.reject(new Error("La cédula no es válida"));
    },
});

export const edad = (fecha) => (fecha ? dayjs().diff(dayjs(fecha), "year") : null);

/**
 * Convierte los valores de un formulario en FormData para enviar foto.
 * - Fechas dayjs -> AAAA-MM-DD
 * - booleanos -> 1/0
 * - `photo` (lista de antd Upload) -> el archivo nuevo, si lo hay
 */
export function aFormData(valores) {
    const fd = new FormData();
    Object.entries(valores).forEach(([clave, valor]) => {
        if (valor === undefined || valor === null || valor === "") return;
        if (clave === "photo") {
            const archivo = Array.isArray(valor) ? valor[0]?.originFileObj : null;
            if (archivo) fd.append("photo", archivo);
            return;
        }
        if (dayjs.isDayjs(valor)) fd.append(clave, valor.format("YYYY-MM-DD"));
        else if (typeof valor === "boolean") fd.append(clave, valor ? "1" : "0");
        else fd.append(clave, valor);
    });
    return fd;
}

// Para Form.Item de Upload: antd entrega el evento, el form guarda la lista
export const normalizarUpload = (e) => (Array.isArray(e) ? e : e?.fileList);
