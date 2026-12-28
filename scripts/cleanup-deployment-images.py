#!/usr/bin/env python3
"""Retain container images and the Fight Club rollback; retire old Fight Club tags."""
import json
import subprocess


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True)


containers = docker("ps", "-aq").split()
protected = {
    item["Image"] for item in json.loads(docker("inspect", *containers))
} if containers else set()
# Fail closed: never clean images without a known live app and rollback.
for kind, reference in [("container", "fight-club-app-1"),
                        ("container", "fight-club-worker-1"),
                        ("image", "fightclub:previous-deployment")]:
    item = json.loads(docker("image", "inspect", reference) if kind == "image"
                      else docker("inspect", reference))[0]
    protected.add(item["Id"] if kind == "image" else item["Image"])

image_ids = sorted(set(docker("image", "ls", "-aq", "fightclub").split()))
for image in json.loads(docker("image", "inspect", *image_ids)) if image_ids else []:
    if image["Id"] in protected:
        continue
    for tag in image.get("RepoTags") or []:
        if tag.startswith("fightclub:"):
            # No force: Docker also protects containers created after our snapshot.
            subprocess.run(["docker", "image", "rm", tag], check=True)

# Cap build cache by size, not age: several releases a day fill the disk within a week.
# 3 GB holds about one build, so the next release can still reuse it.
subprocess.run(["docker", "builder", "prune", "--all", "--force", "--max-used-space", "3gb"], check=True)

# Keep the 5 newest pre-release backups. Daily and migration backups are not matched
# (the backup loop expires daily and pre-release ones after 14 days).
subprocess.run(["docker", "exec", "fight-club-backup-1", "bash", "-c",
                "cd /backups && ls -t fight-club-before-actions-*.archive.gz | tail -n +6 | xargs -r rm --"],
               check=True)
