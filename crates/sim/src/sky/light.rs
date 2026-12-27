//! A single light on the road ahead of us at night. It is a camp, a tree full of
//! fireflies, or nothing at all, and only a scout knows before we are there.

use crate::Sim;
use crate::api::{Event, LoneLight, Pace, SiteKind};
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Light {
    pub kind: LoneLight,
    /// World position.
    pub x: i32,
    /// We have seen for ourselves what it is.
    pub known: bool,
}

impl Sim {
    /// The light as long as it can be seen. By day there is none.
    pub(crate) fn lone_light(&self) -> Option<Light> {
        self.sky.light.filter(|_| self.night() > 0)
    }

    /// Somebody may see one tonight, some time after it has got dark.
    pub(super) fn wait_for_light(&mut self) {
        let comes = self.sky.light.is_none() && !self.route.last_leg() && self.rng.chance(LIGHT_CHANCE);
        self.sky.light_in = comes.then(|| self.rng.range(LIGHT_AFTER).cast_unsigned());
    }

    pub(super) fn follow_light(&mut self) {
        if let Some(light) = self.sky.light {
            self.come_closer(light);
        } else if let Some(left) = self.sky.light_in {
            self.sky.light_in = self.is_dark().then(|| left.saturating_sub(1));
            let busy = self.in_danger() || self.tales.asks() || !self.sky_may_speak();
            if left == 0 && !busy {
                self.see_light();
            }
        }
    }

    fn see_light(&mut self) {
        let Some(light) = self.light_ahead() else { return };
        (self.sky.light, self.sky.light_in) = (Some(light), None);
        let kind = self.town.scout_at_work().then_some(light.kind);
        self.events.push(Event::LightSeen { kind });
    }

    /// Those who camp there have lit a fire. Where nobody does it is something else.
    fn light_ahead(&mut self) -> Option<Light> {
        let ahead = self.beast.x + LIGHT_AHEAD.0..=self.beast.x + LIGHT_AHEAD.1;
        // Whoever walks on gets there before it is light.
        let dark = (DAY_TICKS - NIGHT_LIFTS).checked_sub(self.sky.time)?.cast_signed();
        let reached = self.beast.x + LIGHT_TELLS + dark * PACE_SPEED[Pace::Steady.index()];
        let camps = |site: &&crate::route::Site| site.kind == SiteKind::Travellers && site.amount > 0;
        let camp = self.route.sites.iter().filter(camps).map(|site| site.x).find(|x| ahead.contains(x));
        let x = match camp {
            Some(x) => x,
            None => {
                let x = self.beast.x + self.rng.range((LIGHT_AHEAD.0 / 1_000, LIGHT_AHEAD.1 / 1_000)) * 1_000;
                self.route.room_near(x, *ahead.start())
            }
        };
        let (leg, _) = self.route.leg_at(x)?;
        // Nor do we get there while something else asks for us, or nobody would hear what it was.
        let asks = self
            .tales
            .wayside
            .is_some_and(|wayside| (wayside.x - LIGHT_APART..wayside.x + TALE_CLOSES + LIGHT_TELLS).contains(&x));
        if x > reached || asks {
            return None;
        }
        let kind = match camp {
            Some(_) => LoneLight::Camp,
            None if self.rng.chance(leg.biome.spec().fireflies) => LoneLight::Fireflies,
            None => LoneLight::Nothing,
        };
        Some(Light { kind, x, known: false })
    }

    fn come_closer(&mut self, mut light: Light) {
        let ahead = light.x - self.beast.x;
        if !light.known && ahead <= LIGHT_TELLS {
            // By daylight a tree is a tree.
            let kind = if self.night() > 0 || light.kind == LoneLight::Camp { light.kind } else { LoneLight::Nothing };
            light = Light { kind, known: true, ..light };
            if kind == LoneLight::Fireflies {
                self.joy = (self.joy + FIREFLIES_CHEER * 1_000).min(JOY_MAX * 1_000);
            }
            self.events.push(Event::LightReached { kind });
        }
        let gone = light.known && light.kind == LoneLight::Nothing || ahead < -LIGHT_BEHIND;
        self.sky.light = (!gone).then_some(light);
    }
}
