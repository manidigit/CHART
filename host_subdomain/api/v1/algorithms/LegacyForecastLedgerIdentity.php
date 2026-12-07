<?php
declare(strict_types=1);

function ci_legacy_record_identity(array $record, bool $isEvent): string
{
    // These are derived sync/evaluation annotations, outside the original record identity.
    if ($isEvent) {
        unset($record['evaluationDetails']);
    } else {
        unset($record['syncedToCloud']);
    }

    $sortKeys = static function (array $value) use (&$sortKeys): array {
        if (!array_is_list($value)) {
            ksort($value, SORT_STRING);
        }
        foreach ($value as &$child) {
            if (is_array($child)) {
                $child = $sortKeys($child);
            }
        }
        return $value;
    };

    return json_encode($sortKeys($record), JSON_THROW_ON_ERROR);
}

function ci_check_legacy_record(array $stored, array $incoming, bool $isEvent): void
{
    if (ci_legacy_record_identity($stored, $isEvent) !== ci_legacy_record_identity($incoming, $isEvent)) {
        throw new \DomainException('Legacy forecast ledger content conflict');
    }
}
