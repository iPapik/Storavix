package telemetry

import (
 "errors"
 "math"
 "strings"
 "time"
)
const MaxBMCSensors = 512

type BMCReport struct {
 Source string `json:"source"`
 Status string `json:"status"`
 CollectedAt time.Time `json:"collectedAt"`
 Detail string `json:"detail,omitempty"`
 Sensors []BMCSensor `json:"sensors,omitempty"`
}
type BMCSensor struct {
 Name string `json:"name"`
 Kind string `json:"kind"`
 Value *float64 `json:"value,omitempty"`
 Unit string `json:"unit,omitempty"`
 Health string `json:"health"`
 Detail string `json:"detail,omitempty"`
}
func (b BMCReport) Validate() error {
 if b.Source!="wmi-ipmi" && b.Source!="ipmitool" {return errors.New("invalid BMC source")}
 switch b.Status {case "ok","partial","unavailable","error":default:return errors.New("invalid BMC status")}
 if b.CollectedAt.IsZero() || len(b.Detail)>300 || len(b.Sensors)>MaxBMCSensors {return errors.New("invalid BMC report")}
 if (b.Status=="error" || b.Status=="unavailable") && len(b.Sensors)!=0 {return errors.New("invalid unavailable BMC report")}
 if b.Status=="ok" && len(b.Sensors)==0 {return errors.New("empty BMC report")}
 for _,s:=range b.Sensors {
  if strings.TrimSpace(s.Name)=="" || len(s.Name)>160 || len(s.Unit)>48 || len(s.Detail)>300 {return errors.New("invalid BMC sensor")}
  switch s.Kind {case "temperature","fan","voltage","current","power","memory","processor","chassis","other":default:return errors.New("invalid BMC sensor kind")}
  switch s.Health {case "ok","warning","critical","unknown":default:return errors.New("invalid BMC health")}
  if s.Value!=nil && (math.IsNaN(*s.Value)||math.IsInf(*s.Value,0)||math.Abs(*s.Value)>1e15) {return errors.New("invalid BMC reading")}
 }
 return nil
}
