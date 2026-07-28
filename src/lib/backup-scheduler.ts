/**
 * Service de planification des sauvegardes automatiques
 * Ce service fonctionne côté client et vérifie périodiquement si une sauvegarde doit être lancée
 */

import { apiFetch } from "./api";

type BackupStatus = {
  enabled: boolean;
  time: string;
  maxCount: number;
  lastRun: string | null;
  lastStatus: string | null;
  lastBackup: {
    id: number;
    filename: string;
    totalRecords: number;
    status: string;
    createdAt: string;
  } | null;
};

type SchedulerState = {
  isRunning: boolean;
  intervalId: ReturnType<typeof setInterval> | null;
  lastCheck: Date | null;
};

const state: SchedulerState = {
  isRunning: false,
  intervalId: null,
  lastCheck: null,
};

/**
 * Vérifie si c'est le moment de lancer une sauvegarde
 */
function shouldRunBackup(scheduledTime: string, lastRun: string | null): boolean {
  const now = new Date();
  const [hours, minutes] = scheduledTime.split(":").map(Number);
  
  // Créer la date planifiée pour aujourd'hui
  const scheduledDate = new Date();
  scheduledDate.setHours(hours, minutes, 0, 0);
  
  // Si on a déjà exécuté une sauvegarde aujourd'hui, ne pas relancer
  if (lastRun) {
    const lastRunDate = new Date(lastRun);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lastRunDay = new Date(lastRunDate);
    lastRunDay.setHours(0, 0, 0, 0);
    
    if (lastRunDay.getTime() === today.getTime()) {
      return false;
    }
  }
  
  // Vérifier si on est dans la fenêtre de temps (±5 minutes de l'heure planifiée)
  const timeDiff = Math.abs(now.getTime() - scheduledDate.getTime());
  const fiveMinutes = 5 * 60 * 1000;
  
  return timeDiff <= fiveMinutes && now >= scheduledDate;
}

/**
 * Exécute la vérification et lance la sauvegarde si nécessaire
 */
async function checkAndRunBackup(): Promise<void> {
  state.lastCheck = new Date();
  
  try {
    // Récupérer le statut actuel
    const status = await apiFetch<BackupStatus>("/api/backup/auto");
    
    if (!status.enabled) {
      return;
    }
    
    if (shouldRunBackup(status.time, status.lastRun)) {
      console.log("[BackupScheduler] Lancement de la sauvegarde automatique...");
      
      const result = await apiFetch<{ ok: boolean; filename?: string; error?: string }>(
        "/api/backup/auto",
        { method: "POST", body: JSON.stringify({}) }
      );
      
      if (result.ok) {
        console.log(`[BackupScheduler] Sauvegarde réussie: ${result.filename}`);
      } else {
        console.error("[BackupScheduler] Échec de la sauvegarde:", result.error);
      }
    }
  } catch (error) {
    console.error("[BackupScheduler] Erreur lors de la vérification:", error);
  }
}

/**
 * Démarre le planificateur de sauvegarde
 * Vérifie toutes les minutes si une sauvegarde doit être lancée
 */
export function startBackupScheduler(): void {
  if (state.isRunning) {
    console.log("[BackupScheduler] Déjà en cours d'exécution");
    return;
  }
  
  state.isRunning = true;
  
  // Vérification initiale
  checkAndRunBackup();
  
  // Vérification toutes les minutes
  state.intervalId = setInterval(checkAndRunBackup, 60 * 1000);
  
  console.log("[BackupScheduler] Démarré");
}

/**
 * Arrête le planificateur de sauvegarde
 */
export function stopBackupScheduler(): void {
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  state.isRunning = false;
  console.log("[BackupScheduler] Arrêté");
}

/**
 * Retourne l'état actuel du planificateur
 */
export function getSchedulerState(): SchedulerState {
  return { ...state };
}

/**
 * Force une vérification immédiate
 */
export async function forceCheck(): Promise<void> {
  await checkAndRunBackup();
}
