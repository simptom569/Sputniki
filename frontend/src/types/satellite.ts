import type * as satellite from "satellite.js"

export interface SatelliteData {
  NORAD_CAT_ID: number
  OBJECT_NAME: string
  EPOCH: string
  TLE_LINE1: string
  TLE_LINE2: string
}

export interface ParsedSat {
  id: number
  name: string
  satrec: satellite.SatRec
}

export interface CatalogEntry {
  NORAD_CAT_ID: number
  OBJECT_NAME: string
  OBJECT_ID: string
  OWNER: string
  OBJECT_TYPE: string
  OPS_STATUS_CODE: string
  LAUNCH_DATE: string
  LAUNCH_SITE: string
  DECAY_DATE: string | null
  PERIOD: number
  INCLINATION: number
  APOGEE: number
  PERIGEE: number
  ORBIT_TYPE: string
}
