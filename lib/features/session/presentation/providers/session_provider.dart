import 'package:flutter/foundation.dart';

import 'package:antoma/mockData/session_mock.dart';

class SessionProvider extends ChangeNotifier {
  final List<Map<String, Object?>> _items = SessionMock.items
      .map((item) => Map<String, Object?>.from(item))
      .toList();
  final Map<String, Map<String, Object?>> _conversations =
      SessionMock.conversations.map(
    (key, value) => MapEntry(key, Map<String, Object?>.from(value)),
  );

  List<Map<String, Object?>> get items =>
      _items.map((item) => Map<String, Object?>.from(item)).toList();

  List<Map<String, Object?>> get pendingActions {
    final pending = <Map<String, Object?>>[];
    for (final entry in _conversations.entries) {
      final events = (entry.value['events'] as List? ?? const [])
          .whereType<Map>()
          .map((event) => Map<String, Object?>.from(event));
      for (final event in events) {
        if ((event['type'] == 'approval' || event['type'] == 'question') &&
            event['answer'] == null) {
          pending.add({...event, 'sessionId': entry.key});
        }
      }
    }
    return pending;
  }

  Map<String, Object?>? findById(String id) {
    for (final item in _items) {
      if (item['id'] == id) return Map<String, Object?>.from(item);
    }
    return null;
  }

  List<Map<String, Object?>> eventsFor(String sessionId) {
    final conversation = _conversations[sessionId];
    final events = conversation?['events'] as List? ?? const [];
    return events
        .whereType<Map>()
        .map((event) => Map<String, Object?>.from(event))
        .toList();
  }

  void setStatus(String id, String status) {
    final index = _items.indexWhere((item) => item['id'] == id);
    if (index == -1) return;
    _items[index] = {..._items[index], 'status': status};
    notifyListeners();
  }

  void create(Map<String, Object?> values) {
    _items.add({
      ...values,
      'id': 'session-${DateTime.now().microsecondsSinceEpoch}',
      'status': 'idle',
      'ahead': 0,
      'changed': 0,
      'agents': <String>[],
      'tokens': 0,
      'cost': 0.0,
      'added': 0,
      'removed': 0,
      'files': 0,
      'elapsed': 'now',
    });
    notifyListeners();
  }

  void remove(String id) {
    _items.removeWhere((item) => item['id'] == id);
    _conversations.remove(id);
    notifyListeners();
  }

  void sendMessage(String sessionId, String message) {
    if (message.trim().isEmpty) return;
    final conversation = _conversations.putIfAbsent(
      sessionId,
      () => {
        'accountId': 'a1',
        'tokens': 0,
        'requests': 0,
        'events': <Map<String, Object?>>[],
      },
    );
    final events = List<Map<String, Object?>>.from(
      (conversation['events'] as List? ?? const [])
          .whereType<Map>()
          .map((event) => Map<String, Object?>.from(event)),
    );
    events.add({
      'id': 'event-${DateTime.now().microsecondsSinceEpoch}',
      'type': 'user',
      'text': message.trim(),
    });
    _conversations[sessionId] = {
      ...conversation,
      'events': events,
      'tokens': (conversation['tokens'] as int? ?? 0) + 60,
      'requests': (conversation['requests'] as int? ?? 0) + 1,
    };
    notifyListeners();
  }

  void answerAction(String sessionId, String eventId, String answer) {
    final conversation = _conversations[sessionId];
    if (conversation == null) return;
    final events = (conversation['events'] as List? ?? const [])
        .whereType<Map>()
        .map((event) => Map<String, Object?>.from(event))
        .toList();
    final index = events.indexWhere((event) => event['id'] == eventId);
    if (index == -1) return;
    events[index] = {...events[index], 'answer': answer};
    _conversations[sessionId] = {...conversation, 'events': events};
    notifyListeners();
  }
}
