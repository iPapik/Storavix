//go:build !windows && !linux

package collector
import "github.com/iPapik/Storavix/internal/telemetry"
func ReadBMC() *telemetry.BMCReport {return nil}
