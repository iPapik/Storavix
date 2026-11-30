package collector

import (
 "encoding/json"
 "math"
 "regexp"
 "strconv"
 "strings"
 "time"
 "github.com/iPapik/Storavix/internal/telemetry"
)
func bmcResult(source,status,detail string) *telemetry.BMCReport {
 return &telemetry.BMCReport{Source:source,Status:status,Detail:text(detail,300),CollectedAt:time.Now().UTC()}
}
func bmcKind(name,unit string) string {
 n:=strings.ToLower(name)
 switch strings.ToLower(unit) {
 case "°c","°f","k":return "temperature"
 case "rpm","cfm":return "fan"
 case "v":return "voltage"
 case "a":return "current"
 case "w","va","j":return "power"
 }
 switch {
 case strings.Contains(n,"temp"):return "temperature"
 case strings.Contains(n,"fan") || strings.Contains(n,"tach"):return "fan"
 case strings.Contains(n,"voltage"):return "voltage"
 case strings.Contains(n,"power") || strings.Contains(n,"psu") || strings.Contains(n,"pwr"):return "power"
 case strings.Contains(n,"dimm") || strings.Contains(n,"memory"):return "memory"
 case strings.Contains(n,"cpu") || strings.Contains(n,"processor"):return "processor"
 case strings.Contains(n,"chassis") || strings.Contains(n,"intrusion"):return "chassis"
 default:return "other"
 }
}
func bmcHealth(raw string) string {
 switch strings.ToLower(strings.TrimSpace(raw)) {
 case "ok","normal","non-critical","noncritical","nc","lnc","unc","degraded","pred fail","stressed","warning":
  switch strings.ToLower(strings.TrimSpace(raw)) {case "ok","normal":return "ok";default:return "warning"}
 case "cr","nr","lc","uc","lnr","unr","critical","fatal","error","nonrecover","non-recoverable","failed":return "critical"
 default:return "unknown"
 }
}
var ipmiReading=regexp.MustCompile(`^([+-]?[0-9]+(?:\.[0-9]+)?)\s+(.+)$`)
func parseIPMISensors(raw []byte) []telemetry.BMCSensor {
 out:=make([]telemetry.BMCSensor,0)
 for _,line:=range strings.Split(string(raw),"\n"){
  fields:=strings.SplitN(line,"|",5)
  if len(fields)!=5 {continue}
  name:=clean(fields[0]); if name=="" || strings.TrimSpace(fields[1])=="" {continue}
  // sdr elist: name, sensor number, health, entity, reading/asserted states.
  status:=strings.TrimSpace(fields[2]); reading:=strings.TrimSpace(fields[4])
  sensor:=telemetry.BMCSensor{Name:name,Health:bmcHealth(status),Detail:text(reading,300)}
  if m:=ipmiReading.FindStringSubmatch(reading);m!=nil {
   v,err:=strconv.ParseFloat(m[1],64)
   if err==nil && !math.IsNaN(v) && !math.IsInf(v,0) && math.Abs(v)<=1e15 {
    unit:=strings.ToLower(strings.TrimSpace(m[2]))
    units:=map[string]string{"degrees c":"°C","degrees f":"°F","rpm":"RPM","volts":"V","amps":"A","watts":"W","percent":"%","cubic feet/minute":"CFM","joules":"J","va":"VA"}
    if u:=units[unit];u!="" {sensor.Value=&v;sensor.Unit=u;sensor.Detail=""}
   }
  }
  switch strings.ToLower(reading) {case "no reading","disabled","not available","na","n/a","":if sensor.Value==nil {sensor.Health="unknown"}}
  // Preserve asserted states verbatim. Only classify explicit fault wording.
  lower:=strings.ToLower(reading)
  if sensor.Value==nil && sensor.Health=="ok" {
   switch {
   case strings.Contains(lower,"failure detected") || strings.Contains(lower,"uncorrectable") || strings.Contains(lower,"power supply failure"):sensor.Health="critical"
   case strings.Contains(lower,"predictive failure") || strings.Contains(lower,"redundancy lost") || strings.Contains(lower,"redundancy degraded"):sensor.Health="warning"
   }
  }
  sensor.Kind=bmcKind(name,sensor.Unit)
  out=append(out,sensor)
  if len(out)==telemetry.MaxBMCSensors {break}
 }
 return out
}
type wmiBMCSensor struct {
 Name string
 CurrentState string
 Status string
 HealthState int
 OperationalStatus []int
 BaseUnits int
 UnitModifier int
 RateUnits int
 CurrentReading *float64
}
func parseWMISensors(raw []byte) ([]telemetry.BMCSensor,error) {
 var rows []wmiBMCSensor
 if err:=json.Unmarshal(raw,&rows);err!=nil {return nil,err}
 out:=make([]telemetry.BMCSensor,0)
 for _,r:=range rows {
  name:=clean(r.Name);if name=="" {continue}
  health:=bmcHealth(r.CurrentState)
  if health=="unknown" {health=bmcHealth(r.Status)}
  switch r.HealthState {case 5:if health=="unknown"{health="ok"};case 10,15:if health!="critical"{health="warning"};case 20,25,30:health="critical"}
  for _,s:=range r.OperationalStatus {switch s {case 3,4,5:if health!="critical"{health="warning"};case 6,7:health="critical";case 12,13:health="unknown"}}
  sensor:=telemetry.BMCSensor{Name:name,Health:health,Detail:text(strings.TrimSpace(r.CurrentState),300)}
  units:=map[int]string{2:"°C",3:"°F",4:"K",5:"V",6:"A",7:"W",8:"J",10:"VA",18:"CFM",19:"RPM",20:"Hz",65:"%"}
  if unit:=units[r.BaseUnits];unit!="" && r.CurrentReading!=nil && r.UnitModifier>=-12 && r.UnitModifier<=12 && r.RateUnits==0 && health!="unknown" {
   v:=*r.CurrentReading*math.Pow10(r.UnitModifier)
   if !math.IsNaN(v)&&!math.IsInf(v,0)&&math.Abs(v)<=1e15 {sensor.Value=&v;sensor.Unit=unit}
  }
  if sensor.Detail=="" {sensor.Detail=text(r.Status,300)}
  sensor.Kind=bmcKind(name,sensor.Unit)
  out=append(out,sensor)
  if len(out)==telemetry.MaxBMCSensors {break}
 }
 return out,nil
}
